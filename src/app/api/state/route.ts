import { database } from '../../../server/db';
import { body, endpoint, json, record, InputError } from '../../../server/http';
export const dynamic = 'force-dynamic';
export const GET = endpoint(() => {
  const db = database();
  const completed = db.prepare('SELECT DISTINCT lessonId FROM attempts WHERE correct=1 ORDER BY lessonId').all().map(row => row.lessonId);
  const attempts = db.prepare('SELECT trackId,lessonId,choice,correct,createdAt FROM attempts ORDER BY id DESC LIMIT 200').all().map(row => ({ ...row, correct: Boolean(row.correct) }));
  const settings = Object.fromEntries(db.prepare('SELECT key,value FROM settings').all().map(row => [String(row.key), JSON.parse(String(row.value))]));
  return json({ completed, attempts, settings });
});
export const POST = endpoint(async request => {
  const settings = record((await body(request, 16384)).settings);
  const entries = Object.entries(settings);
  if (entries.length > 40 || entries.some(([key,value]) => !/^[a-zA-Z][a-zA-Z0-9_-]{0,49}$/.test(key) || !(['boolean','string','number'].includes(typeof value)) || (typeof value === 'string' && value.length > 300) || (typeof value === 'number' && !Number.isFinite(value)))) throw new InputError('Некорректные настройки');
  const db = database();
  const upsert = db.prepare('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
  db.exec('BEGIN');
  try { for (const [k,v] of entries) upsert.run(k,JSON.stringify(v)); db.exec('COMMIT'); }
  catch (error) { db.exec('ROLLBACK'); throw error; }
  return json({ ok: true });
});
