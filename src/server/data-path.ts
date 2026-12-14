import {
  chmodSync, closeSync, fsyncSync, linkSync, lstatSync, mkdirSync,
  mkdtempSync, openSync, rmSync
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

// Pure resolver shared by the app, launcher and standalone backup utility.
// The XDG specification requires ignoring relative values of XDG_DATA_HOME.
export function databasePath(): string {
  if (process.env.ACADEMY_DB_PATH) return resolve(process.env.ACADEMY_DB_PATH);
  const xdg = process.env.XDG_DATA_HOME;
  const root = xdg && isAbsolute(xdg) ? xdg : join(homedir(), '.local', 'share');
  return resolve(root, 'dev-academy', 'academy.sqlite');
}

function hasFile(path: string) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (stat && !stat.isFile()) throw Error('Для базы данных нужен обычный файл');
  return !!stat;
}

function sync(path: string) {
  const fd = openSync(path, 'r');
  try { fsyncSync(fd); } finally { closeSync(fd); }
}

// A read-only SQLite snapshot includes committed WAL transactions. Keep the
// source intact and publish atomically without replacing a concurrent writer.
function adoptLegacy(source: string, target: string) {
  const parent = dirname(target);
  const temporary = mkdtempSync(join(parent, '.adopt-'));
  const copy = join(temporary, 'snapshot.sqlite');
  try {
    const legacy = new DatabaseSync(source, { readOnly: true });
    try {
      legacy.exec('PRAGMA trusted_schema=OFF; PRAGMA busy_timeout=5000');
      legacy.prepare('VACUUM INTO ?').run(copy);
    } finally { legacy.close(); }
    chmodSync(copy, 0o600);
    const snapshot = new DatabaseSync(copy, { readOnly: true });
    try {
      snapshot.exec('PRAGMA trusted_schema=OFF');
      const version = Number(snapshot.prepare('PRAGMA user_version').get()?.user_version);
      if (version < 1 || version > 4 ||
          snapshot.prepare('PRAGMA integrity_check').get()?.integrity_check !== 'ok') {
        throw Error('Не удалось проверить прежнюю базу. Исходный файл сохранён.');
      }
      for (const table of ['attempts', 'notes', 'cards', 'settings']) {
        if (!snapshot.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?").get(table)) {
          throw Error('Файл не является базой Dev Academy. Исходный файл сохранён.');
        }
      }
    } finally { snapshot.close(); }
    sync(copy);
    linkSync(copy, target);
    sync(parent);
  } finally { rmSync(temporary, { recursive: true, force: true }); }
}

export function prepareDatabasePath(): string {
  const path = databasePath();
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  if (hasFile(path)) return path;
  for (const suffix of ['-wal', '-shm', '-journal']) {
    if (hasFile(path + suffix) && !hasFile(path)) {
      throw Error('Обнаружен журнал без файла базы. Проверьте резервные копии.');
    }
  }
  const legacy = resolve('.data', 'academy.sqlite');
  try {
    if (!process.env.ACADEMY_DB_PATH && hasFile(legacy)) {
      adoptLegacy(legacy, path);
    } else {
      closeSync(openSync(path, 'wx', 0o600));
    }
  } catch (error) {
    // Another process may have initialized this path while we were copying.
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST' || !hasFile(path)) throw error;
  }
  return path;
}
