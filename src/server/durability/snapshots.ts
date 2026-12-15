import { createHash, randomUUID } from "node:crypto";
import { constants, createReadStream } from "node:fs";
import {
  chmod,
  copyFile,
  link,
  lstat,
  mkdir,
  mkdtemp,
  open,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";

const interval = 6 * 60 * 60 * 1000;
const format = "dev-academy/sqlite-1";
const dbKey = (file: string) =>
  createHash("sha256").update(basename(file)).digest("hex").slice(0, 12);
export const snapshotDir = (file: string) =>
  join(dirname(resolve(file)), "backups");

async function sha256(file: string) {
  const hash = createHash("sha256");
  for await (const part of createReadStream(file)) hash.update(part);
  return hash.digest("hex");
}

async function flush(path: string) {
  const handle = await open(path, "r");
  try {
    await handle.sync();
  } finally {
    await handle.close();
  }
}

async function fileExists(file: string) {
  try {
    await lstat(file);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw error;
  }
}

// Do not change permissions of arbitrary existing parent directories.
async function privateDir(dir: string) {
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const stat = await lstat(dir);
  if (
    !stat.isDirectory() ||
    (stat.mode & 0o077) !== 0 ||
    stat.uid !== process.getuid?.()
  ) {
    throw Error(
      "Каталог резервных копий должен принадлежать вам и быть закрыт для остальных (права 700).",
    );
  }
}

const tables = [
  ["attempts", "id trackId lessonId choice correct createdAt", 1],
  ["notes", "id title body updatedAt", 1],
  ["settings", "key value", 1],
  ["cards", "id front back streak dueAt lastReviewedAt", 1],
  [
    "imported_attempts",
    "fingerprint trackId lessonId choice reportedCorrect createdAt",
    2,
  ],
  ["studio_state", "key value revision updatedAt", 3],
  ["mentor_messages", "id role content model status createdAt", 3],
  ["mentor_sessions", "id title model trackId lessonId createdAt updatedAt openedAt", 4],
  ["mentor_membership", "messageId sessionId", 4],
  ["card_tracks", "cardId trackId", 4],
  ["course_progress", "blockId trackId attempts passed updatedAt", 4],
] as const;

// Validate the private staged copy, not a mutable live database.
function inspect(file: string) {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    db.exec("PRAGMA trusted_schema = OFF; PRAGMA query_only = ON");
    const version = Number(
      db.prepare("PRAGMA user_version").get()?.user_version,
    );
    const invalid = () =>
      Error("Несовместимая схема SQLite: нужна база Dev Academy версии 1–4.");
    if (version < 1 || version > 4) throw invalid();
    const expected = tables.filter(([, , introduced]) => introduced <= version);
    const actual = db
      .prepare(
        "SELECT name,type FROM pragma_table_list WHERE schema='main' AND name NOT LIKE 'sqlite_%'",
      )
      .all();
    if (
      actual.length !== expected.length ||
      actual.some((row) => row.type !== "table") ||
      db
        .prepare(
          "SELECT name FROM sqlite_schema WHERE type IN ('trigger','view')",
        )
        .get()
    )
      throw invalid();
    for (const [table, columns] of expected) {
      const fields = db
        .prepare("SELECT name FROM pragma_table_info(?)")
        .all(table)
        .map((field) => field.name);
      if (!columns.split(" ").every((column) => fields.includes(column)))
        throw invalid();
    }
    if (
      db.prepare("PRAGMA integrity_check(1)").get()?.integrity_check !== "ok" ||
      db.prepare("PRAGMA foreign_key_check").get()
    )
      throw Error("Нарушена целостность базы SQLite.");
    return version;
  } finally {
    db.close();
  }
}

export async function createSnapshot(
  source: string,
  kind: "manual" | "auto" = "manual",
) {
  const dir = snapshotDir(source);
  if (!(await lstat(source)).isFile())
    throw Error("Нужен обычный файл базы Dev Academy.");
  await privateDir(dir);
  const stage = await mkdtemp(join(dir, ".partial-"));
  const temp = join(stage, "snapshot.sqlite");
  try {
    const db = new DatabaseSync(source, { readOnly: true, timeout: 5000 });
    try {
      db.exec("PRAGMA trusted_schema = OFF");
      await backup(db, temp);
    } finally {
      db.close();
    }
    await chmod(temp, 0o600);
    const schemaVersion = inspect(temp);
    const createdAt = new Date().toISOString();
    const name =
      [
        "academy",
        dbKey(source),
        kind,
        "v" + schemaVersion,
        createdAt.replaceAll(":", "-"),
        randomUUID(),
      ].join("-") + ".sqlite";
    const meta = {
      format,
      name,
      createdAt,
      schemaVersion,
      kind,
      bytes: (await lstat(temp)).size,
      sha256: await sha256(temp),
    };
    await writeFile(temp + ".json", JSON.stringify(meta) + "\n", {
      flag: "wx",
      mode: 0o600,
    });
    await flush(temp);
    await flush(temp + ".json");
    const dest = join(dir, name);
    // link(2), unlike rename(2), cannot replace an existing file. Publish SQLite last.
    await link(temp + ".json", dest + ".json");
    await link(temp, dest);
    await flush(dir);
    return meta;
  } finally {
    await rm(stage, { recursive: true, force: true });
  }
}

export async function snapshotIfDue(source: string, now = Date.now()) {
  if (!(await fileExists(source))) return;
  const dir = snapshotDir(source);
  await privateDir(dir);
  const prefix = "academy-" + dbKey(source) + "-auto-";
  for (const name of (await readdir(dir)).reverse()) {
    if (!name.startsWith(prefix) || !name.endsWith(".sqlite")) continue;
    const file = join(dir, name);
    const stat = await lstat(file);
    const age = now - stat.mtimeMs;
    if (
      stat.isFile() &&
      age >= 0 &&
      age < interval &&
      (await fileExists(file + ".json"))
    )
      return;
  }
  return createSnapshot(source, "auto");
}

// No API ever switches a running database. The operator chooses the new path
// explicitly on a subsequent server start, after stopping the previous instance.
export async function restoreSnapshot(
  source: string,
  live: string,
  destination?: string,
) {
  const file = resolve(source);
  const target = destination
    ? resolve(destination)
    : join(
        dirname(resolve(live)),
        "academy-recovered-" + randomUUID() + ".sqlite",
      );
  if (target === resolve(live) || !target.endsWith(".sqlite")) {
    throw Error("Выберите новый файл .sqlite, отличный от рабочей базы.");
  }
  for (const suffix of ["", "-wal", "-shm", "-journal"]) {
    if (await fileExists(target + suffix))
      throw Error(
        "Файл назначения или его журнал уже существует. Выберите новый путь.",
      );
  }
  const header = await lstat(file + ".json");
  const dbFile = await lstat(file);
  if (!header.isFile() || header.size > 4096 || !dbFile.isFile())
    throw Error("Нужна пара файлов снимка .sqlite и .sqlite.json.");
  const meta = JSON.parse(await readFile(file + ".json", "utf8"));
  if (
    !meta ||
    meta.format !== format ||
    meta.name !== basename(file) ||
    meta.bytes !== dbFile.size ||
    !Number.isInteger(meta.schemaVersion)
  )
    throw Error("Неверные метаданные снимка.");
  const dir = dirname(target);
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const stage = await mkdtemp(join(dir, ".recovery-"));
  const temp = join(stage, "recovered.sqlite");
  try {
    await copyFile(file, temp, constants.COPYFILE_EXCL);
    await chmod(temp, 0o600);
    if ((await sha256(temp)) !== meta.sha256)
      throw Error("Контрольная сумма SHA-256 не совпадает. Снимок повреждён.");
    if (inspect(temp) !== meta.schemaVersion)
      throw Error("Версия схемы не совпадает с метаданными.");
    await flush(temp);
    await link(temp, target);
    await flush(dir);
    return target;
  } finally {
    await rm(stage, { recursive: true, force: true });
  }
}
