import { DatabaseSync } from 'node:sqlite';
import { prepareDatabasePath } from './data-path';
export { databasePath } from './data-path';

function schemaVersion(connection: DatabaseSync) {
  const version = Number(connection.prepare('PRAGMA user_version').get()?.user_version);
  if (version < 0 || version > 4) throw Error('Неподдерживаемая версия базы');
  return version;
}

let db: DatabaseSync | undefined;
export function database() {
  if (db) return db;
  const next = new DatabaseSync(prepareDatabasePath());
  try {
    next.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA trusted_schema=OFF;');
    schemaVersion(next);
    next.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;');
    next.exec('BEGIN IMMEDIATE');
    const version = schemaVersion(next);
    if (version === 0) next.exec(`
      CREATE TABLE attempts(id INTEGER PRIMARY KEY, trackId TEXT NOT NULL, lessonId TEXT NOT NULL, choice INTEGER NOT NULL CHECK(choice>=0), correct INTEGER NOT NULL CHECK(correct IN (0,1)), createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
      CREATE INDEX attempt_lesson ON attempts(lessonId, correct);
      CREATE TABLE notes(id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, updatedAt TEXT NOT NULL);
      CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE cards(id TEXT PRIMARY KEY, front TEXT NOT NULL, back TEXT NOT NULL, streak INTEGER NOT NULL DEFAULT 0, dueAt TEXT NOT NULL, lastReviewedAt TEXT);
      PRAGMA user_version=1;
    `);
    if (version < 2) next.exec(`CREATE TABLE imported_attempts(fingerprint TEXT PRIMARY KEY, trackId TEXT NOT NULL, lessonId TEXT NOT NULL, choice INTEGER NOT NULL CHECK(choice>=0), reportedCorrect INTEGER NOT NULL CHECK(reportedCorrect IN (0,1)), createdAt TEXT NOT NULL); PRAGMA user_version=2;`);
    if (version < 3) next.exec(`
      CREATE TABLE studio_state(
        key TEXT PRIMARY KEY NOT NULL CHECK(length(key) BETWEEN 1 AND 128),
        value TEXT NOT NULL CHECK(json_valid(value) AND length(CAST(value AS BLOB)) <= 524288),
        revision INTEGER NOT NULL CHECK(revision >= 1),
        updatedAt TEXT NOT NULL
      ) STRICT;
      CREATE TABLE mentor_messages(
        id INTEGER PRIMARY KEY,
        role TEXT NOT NULL CHECK(role IN ('user','assistant')),
        content TEXT NOT NULL,
        model TEXT NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('complete','interrupted','error','streaming')),
        createdAt TEXT NOT NULL
      ) STRICT;
      PRAGMA user_version=3;
    `);
    // K8 conversations were a flat journal with unknown provenance. Retain all
    // old rows, never infer a topic, and never feed them to a new conversation.
    if (version < 4) next.exec(`
      CREATE TABLE mentor_sessions(
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 100),
        model TEXT NOT NULL,
        trackId TEXT NOT NULL CHECK(trackId IN ('cpp','frontend','devops','general')),
        lessonId TEXT NOT NULL CHECK(lessonId='' OR trackId <> 'general'),
        createdAt TEXT NOT NULL,
        updatedAt TEXT NOT NULL,
        openedAt INTEGER NOT NULL
      ) STRICT;
      CREATE INDEX mentor_scope ON mentor_sessions(trackId,lessonId,openedAt DESC);
      CREATE TABLE mentor_membership(
        messageId INTEGER PRIMARY KEY REFERENCES mentor_messages(id) ON DELETE CASCADE,
        sessionId TEXT NOT NULL REFERENCES mentor_sessions(id) ON DELETE CASCADE
      ) STRICT;
      CREATE INDEX mentor_session_messages ON mentor_membership(sessionId,messageId);
      CREATE TABLE card_tracks(
        cardId TEXT PRIMARY KEY NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
        trackId TEXT NOT NULL CHECK(trackId IN ('cpp','frontend','devops'))
      ) STRICT;
      CREATE TABLE course_progress(
        blockId TEXT PRIMARY KEY NOT NULL,
        trackId TEXT NOT NULL CHECK(trackId IN ('cpp','frontend','devops')),
        attempts INTEGER NOT NULL CHECK(attempts>=1),
        passed INTEGER NOT NULL CHECK(passed IN (0,1)),
        updatedAt TEXT NOT NULL
      ) STRICT;
      PRAGMA user_version=4;
    `);
    next.exec('COMMIT');
    db = next;
  } catch (error) {
    try { next.exec('ROLLBACK'); } catch { /* No active transaction. */ }
    next.close();
    throw error;
  }
  return db;
}
