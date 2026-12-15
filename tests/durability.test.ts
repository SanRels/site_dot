import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { database } from "../src/server/db";
import { GET, POST } from "../src/app/api/studio-state/route";

test("Миграция 1 → 3: сбой на последней таблице отменяет промежуточную схему", () => {
  const temp = mkdtempSync(join(tmpdir(), "academy-rollback-"));
  const file = join(temp, "test.sqlite");
  process.env.ACADEMY_DB_PATH = file;
  try {
    const db = new DatabaseSync(file);
    try {
      db.exec(`
      PRAGMA user_version=1;
      CREATE TABLE notes(id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, updatedAt TEXT NOT NULL);
      INSERT INTO notes VALUES('old','Тема','Мой конспект','2024-01-01T00:00:00Z');
      CREATE TABLE mentor_messages(id INTEGER PRIMARY KEY);
      `);
    } finally {
      db.close();
    }
    assert.throws(database, /mentor_messages already exists/);
    const reopened = new DatabaseSync(file, { readOnly: true });
    try {
      assert.equal(
        reopened.prepare("PRAGMA user_version").get()?.user_version,
        1,
      );
      assert.equal(
        reopened.prepare("SELECT body FROM notes").get()?.body,
        "Мой конспект",
      );
      assert.deepEqual(
        reopened
          .prepare(
            "SELECT name FROM sqlite_schema WHERE name IN ('imported_attempts','studio_state')",
          )
          .all(),
        [],
      );
      assert.equal(
        reopened.prepare("PRAGMA integrity_check").get()?.integrity_check,
        "ok",
      );
    } finally {
      reopened.close();
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

test("Две вкладки: запись с устаревшей версией отклоняется без потери черновика", async () => {
  const temp = mkdtempSync(join(tmpdir(), "academy-revision-"));
  process.env.ACADEMY_DB_PATH = join(temp, "test.sqlite");
  const origin = "http://127.0.0.1:3109";
  const url = origin + "/api/studio-state?key=studio";
  const headers = {
    host: "127.0.0.1:3109",
    origin,
    "content-type": "application/json",
  };
  const read = async () => (await GET(new Request(url, { headers }))).json();
  const write = (value: number, revision: number) =>
    POST(
      new Request(url, {
        method: "POST",
        headers,
        body: JSON.stringify({ key: "studio", value, revision }),
      }),
    );
  try {
    assert.deepEqual(await read(), { key: "studio", value: null, revision: 0 });
    assert.deepEqual(await (await write(1, 0)).json(), {
      key: "studio",
      value: 1,
      revision: 1,
    });
    const responses = await Promise.all([write(2, 1), write(3, 1)]);
    assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
    const success = await responses.find((r) => r.ok)!.json();
    assert.equal(success.revision, 2);
    assert([2, 3].includes(success.value));
    assert.equal((await write(4, 0)).status, 409);
    assert.deepEqual(await read(), success);
  } finally {
    database().close();
    rmSync(temp, { recursive: true, force: true });
  }
});
