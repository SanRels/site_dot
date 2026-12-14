import { database } from '../../../server/db';
import { body, endpoint, identifier, InputError, record, str, json } from '../../../server/http';
export const GET = endpoint(() => {
  const db = database();
  return new Response(JSON.stringify({
    version:1,
    notes:db.prepare('SELECT * FROM notes ORDER BY updatedAt').all(),
    cards:db.prepare('SELECT * FROM cards ORDER BY dueAt').all(),
    attempts:db.prepare('SELECT trackId,lessonId,choice,correct,createdAt FROM attempts ORDER BY id').all(),
    settings:db.prepare('SELECT * FROM settings ORDER BY key').all(),
  }),{headers:{'content-type':'application/json','content-disposition':'attachment; filename="dev-academy-backup.json"','cache-control':'no-store'}});
});
// Restore is intentionally limited to notes; importing arbitrary attempts cannot confer mastery.
export const POST = endpoint(async request => {
  const data = await body(request,1048576);
  if (data.version !== 1 || !Array.isArray(data.notes) || data.notes.length > 1000) throw new InputError('Некорректная копия заметок');
  const notes = data.notes.map(value => {
    const n = record(value);
    return {id:identifier(n.id),title:str(n.title,150).trim(),body:str(n.body,30000,true)};
  });
  const db = database(), insert = db.prepare('INSERT INTO notes VALUES(?,?,?,?) ON CONFLICT(id) DO NOTHING');
  const stamp = new Date().toISOString();
  let imported = 0;
  db.exec('BEGIN');
  try { for (const note of notes) imported += Number(insert.run(note.id,note.title,note.body,stamp).changes); db.exec('COMMIT'); }
  catch (error) { db.exec('ROLLBACK'); throw error; }
  return json({imported,skipped:notes.length-imported,scope:'notes'});
});
