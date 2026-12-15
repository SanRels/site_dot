import { database } from '../../../server/db';
import { body, endpoint, InputError, json } from '../../../server/http';

export const dynamic = 'force-dynamic';
const maxBytes = 512 * 1024;

function stateKey(key: unknown): string {
  if (typeof key !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/.test(key)) {
    throw new InputError('Некорректный ключ рабочего пространства');
  }
  return key;
}

function validate(value: unknown, depth = 0): void {
  if (depth > 64 || value === undefined || (typeof value === 'number' && !Number.isFinite(value))) {
    throw new InputError('Некорректное значение в рабочем пространстве');
  }
  if (value !== null && typeof value === 'object') {
    for (const child of Object.values(value)) validate(child, depth + 1);
  }
}

export const GET = endpoint(request => {
  const key = stateKey(new URL(request.url).searchParams.get('key'));
  const entry = database().prepare('SELECT value,revision FROM studio_state WHERE key=?').get(key);
  return json({ key, value: entry ? JSON.parse(String(entry.value)) : null, revision: entry?.revision ?? 0 });
});

export const POST = endpoint(async request => {
  const { key: rawKey, value, revision } = await body(request, maxBytes + 1024);
  const key = stateKey(rawKey);
  validate(value);
  const encoded = JSON.stringify(value);
  if (Buffer.byteLength(encoded) > maxBytes) throw new InputError('Запись превышает 512 КиБ', 413);
  if (revision !== undefined && (typeof revision !== 'number' || !Number.isSafeInteger(revision) || revision < 0)) {
    throw new InputError('Некорректная версия записи');
  }
  const db = database();
  const updatedAt = new Date().toISOString();
  // One SQLite statement per write: no separate read → update race. Revision
  // zero means create-only; a positive revision can only update an existing row.
  const saved = revision
    ? db.prepare(`UPDATE studio_state SET value=?, revision=revision+1, updatedAt=?
                  WHERE key=? AND revision=? RETURNING revision`).get(encoded, updatedAt, key, revision)
    : db.prepare(`INSERT INTO studio_state(key,value,revision,updatedAt) VALUES(?,?,1,?)
                  ON CONFLICT(key) DO UPDATE SET value=excluded.value, revision=studio_state.revision+1,
                  updatedAt=excluded.updatedAt WHERE ? IS NULL RETURNING revision`)
        .get(key, encoded, updatedAt, revision ?? null);
  if (!saved) throw new InputError('Запись изменилась в другом окне. Обновите данные перед сохранением.', 409);
  return json({ key, value, revision: saved.revision });
});
