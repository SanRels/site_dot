import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

let db: DatabaseSync | undefined;
export function database() {
  if (db) return db;
  const path = resolve(process.env.ACADEMY_DB_PATH || '.data/academy.sqlite');
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const next = new DatabaseSync(path);
  try {
    next.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
    next.exec('BEGIN IMMEDIATE');
    const version = Number(next.prepare('PRAGMA user_version').get()?.user_version);
    if (version > 2) throw Error('Неподдерживаемая версия базы');
    if (version === 0) next.exec(`
      CREATE TABLE attempts(id INTEGER PRIMARY KEY, trackId TEXT NOT NULL, lessonId TEXT NOT NULL, choice INTEGER NOT NULL CHECK(choice>=0), correct INTEGER NOT NULL CHECK(correct IN (0,1)), createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
      CREATE INDEX attempt_lesson ON attempts(lessonId, correct);
      CREATE TABLE notes(id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, updatedAt TEXT NOT NULL);
      CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE cards(id TEXT PRIMARY KEY, front TEXT NOT NULL, back TEXT NOT NULL, streak INTEGER NOT NULL DEFAULT 0, dueAt TEXT NOT NULL, lastReviewedAt TEXT);
      PRAGMA user_version=1;
    `);
    if (version < 2) next.exec(`CREATE TABLE imported_attempts(fingerprint TEXT PRIMARY KEY, trackId TEXT NOT NULL, lessonId TEXT NOT NULL, choice INTEGER NOT NULL CHECK(choice>=0), reportedCorrect INTEGER NOT NULL CHECK(reportedCorrect IN (0,1)), createdAt TEXT NOT NULL); PRAGMA user_version=2;`);
    next.exec('COMMIT');
    db = next;
  } catch (error) {
    try { next.exec('ROLLBACK'); } catch { /* No active transaction. */ }
    next.close();
    throw error;
  }
  return db;
}
