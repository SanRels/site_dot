import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  createSnapshot,
  restoreSnapshot,
  snapshotDir,
  snapshotIfDue,
} from "../src/server/durability/snapshots.ts";

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "academy-snapshot-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "live.sqlite");
  const env = { ...process.env, ACADEMY_DB_PATH: file };
  const run = (...args) =>
    execFileSync(process.execPath, args, { env, encoding: "utf8" }).trim();
  run(
    "--import",
    "tsx",
    "-e",
    "require('./src/server/db.ts').database().close()",
  );
  return { dir, file, run };
}

test("Снимок включает подтверждённые записи WAL, но не чужую открытую транзакцию", async (t) => {
  const { file, dir } = fixture(t);
  const db = new DatabaseSync(file);
  t.after(() => db.close());
  db.exec(`PRAGMA wal_autocheckpoint=0;
    INSERT INTO settings VALUES ('theme','dark');
    INSERT INTO studio_state VALUES ('project.cpp','"черновик"',1,'2026-12-14T00:00:00.000Z');
    INSERT INTO mentor_messages VALUES (1,'assistant','Подумай о границе','local','complete','2026-12-14T00:00:00.000Z');
    BEGIN IMMEDIATE;
    UPDATE settings SET value='light';`);
  assert.ok(statSync(file + "-wal").size > 0);
  const snap = await createSnapshot(file);
  db.exec("COMMIT");
  const path = join(snapshotDir(file), snap.name);
  assert.equal(snap.schemaVersion, 4);
  assert.equal(statSync(snapshotDir(file)).mode & 0o777, 0o700);
  for (const f of [path, path + ".json"])
    assert.equal(statSync(f).mode & 0o777, 0o600);
  assert.deepEqual(JSON.parse(readFileSync(path + ".json", "utf8")), snap);
  const restored = await restoreSnapshot(path, file);
  assert.notEqual(restored, file);
  assert.equal(statSync(restored).mode & 0o777, 0o600);
  const copy = new DatabaseSync(restored, { readOnly: true });
  try {
    assert.equal(
      copy.prepare("SELECT value FROM settings").get().value,
      "dark",
    );
    assert.equal(
      copy.prepare("SELECT value FROM studio_state").get().value,
      '"черновик"',
    );
    assert.equal(
      copy.prepare("SELECT content FROM mentor_messages").get().content,
      "Подумай о границе",
    );
  } finally {
    copy.close();
  }
  assert.equal(db.prepare("SELECT value FROM settings").get().value, "light");
  await assert.rejects(restoreSnapshot(path, file, file), /отличный/);
  await assert.rejects(restoreSnapshot(path, file, restored), /существует/);
  const orphan = join(dir, "orphan.sqlite");
  writeFileSync(orphan + "-wal", "previous");
  await assert.rejects(restoreSnapshot(path, file, orphan), /существует/);
  assert.ok(!existsSync(orphan));
});

test("Автокопия не создаёт БД, учитывает интервал и не вытесняет ручные снимки", async (t) => {
  const { file, dir } = fixture(t);
  const absent = join(dir, "absent.sqlite");
  assert.equal(await snapshotIfDue(absent), undefined);
  assert.ok(!existsSync(absent));
  assert.equal((await snapshotIfDue(file)).kind, "auto");
  assert.equal(await snapshotIfDue(file), undefined);
  await Promise.all([createSnapshot(file), createSnapshot(file)]);
  assert.ok(await snapshotIfDue(file, Date.now() + 6 * 3600000 + 1));
  assert.equal(
    readdirSync(snapshotDir(file)).filter((x) => x.endsWith(".sqlite")).length,
    4,
  );
});

test("Повреждение, подмена метаданных или неизвестная схема не публикуются", async (t) => {
  const { file, dir } = fixture(t);
  const snap = await createSnapshot(file);
  const path = join(snapshotDir(file), snap.name);
  const target = join(dir, "recovered.sqlite");
  writeFileSync(path + ".json", JSON.stringify({ ...snap, schemaVersion: 1 }));
  await assert.rejects(restoreSnapshot(path, file, target), /Версия схемы/);
  writeFileSync(path + ".json", JSON.stringify(snap));
  const data = readFileSync(path);
  data[0] ^= 1;
  writeFileSync(path, data);
  await assert.rejects(restoreSnapshot(path, file, target), /SHA-256/);
  assert.ok(!existsSync(target));
  const db = new DatabaseSync(file);
  db.exec("PRAGMA user_version=9");
  db.close();
  await assert.rejects(createSnapshot(file), /Несовместимая/);
  assert.equal(readdirSync(snapshotDir(file)).length, 2);
});

test("CLI: копия версии 2 доступна после миграции восстановленного файла; исходник остаётся v2", (t) => {
  const { file, dir, run } = fixture(t);
  const db = new DatabaseSync(file);
  db.exec(
    "DROP TABLE mentor_membership; DROP TABLE mentor_sessions; DROP TABLE card_tracks; DROP TABLE course_progress; DROP TABLE studio_state; DROP TABLE mentor_messages; PRAGMA user_version=2; INSERT INTO settings VALUES ('theme','system')",
  );
  db.close();
  const path = run("scripts/data-backup.mjs");
  const target = join(dir, "next.sqlite");
  assert.ok(run("scripts/data-restore.mjs", path, target).includes(target));
  run(
    "--import",
    "tsx",
    "-e",
    `process.env.ACADEMY_DB_PATH=${JSON.stringify(target)}; require('./src/server/db.ts').database().close()`,
  );
  for (const [source, version] of [
    [file, 2],
    [target, 4],
  ]) {
    const verification = new DatabaseSync(source, { readOnly: true });
    try {
      assert.equal(
        verification.prepare("PRAGMA user_version").get().user_version,
        version,
      );
      assert.equal(
        verification.prepare("SELECT value FROM settings").get().value,
        "system",
      );
    } finally {
      verification.close();
    }
  }
});

test("Сборка не создаёт автокопию; при старте сервера повторная регистрация без дублей", (t) => {
  const { file, run } = fixture(t);
  run(
    "--import",
    "tsx",
    "-e",
    `
    process.env.NEXT_RUNTIME='nodejs';
    process.env.NEXT_PHASE='phase-production-build';
    const {register}=require('./src/instrumentation.ts');
    (async()=>{
      await register();
      if (require('node:fs').existsSync(require('node:path').join(require('node:path').dirname(process.env.ACADEMY_DB_PATH),'backups'))) throw Error('build wrote a backup');
      delete process.env.NEXT_PHASE;
      await register();
      await register();
    })().catch(error=>{console.error(error);process.exitCode=1});
  `,
  );
  assert.equal(
    readdirSync(snapshotDir(file)).filter((x) => x.endsWith(".sqlite")).length,
    1,
  );
});

test("API требует локальный Origin, не принимает путь и не раскрывает каталог данных", (t) => {
  const { file, run } = fixture(t);
  const responses = JSON.parse(
    run(
      "--import",
      "tsx",
      "-e",
      `
    const {POST}=require('./src/app/api/snapshots/route.ts');
    const api='http://127.0.0.1:3000';
    async function send(origin,body){
      const response=await POST(new Request(api+'/api/snapshots',{
        method:'POST', headers:{host:'127.0.0.1:3000',origin,'content-type':'application/json'},body:JSON.stringify(body)
      }));
      return [response.status,await response.json()];
    }
    (async()=>{
      console.log(JSON.stringify([await send('https://example.com',{}),await send(api,{path:'test'}),await send(api,{})]));
    })().catch(error=>{console.error(error);process.exitCode=1});
  `,
    ),
  );
  assert.deepEqual(
    responses.map(([status]) => status),
    [403, 400, 201],
  );
  const result = responses[2][1];
  assert.deepEqual(Object.keys(result).sort(), [
    "bytes",
    "createdAt",
    "name",
    "schemaVersion",
  ]);
  assert.ok(!result.name.includes("/"));
  assert.ok(existsSync(join(snapshotDir(file), result.name)));
});
