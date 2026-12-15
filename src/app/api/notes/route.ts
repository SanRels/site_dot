import { randomUUID } from 'node:crypto';
import { database } from '../../../server/db';
import { body, endpoint, identifier, json, str } from '../../../server/http';
export const GET = endpoint(() => json({ notes: database().prepare('SELECT * FROM notes ORDER BY updatedAt DESC LIMIT 1000').all() }));
export const POST = endpoint(async request => {
  const data = await body(request);
  const note = { id: data.id === undefined ? randomUUID() : identifier(data.id), title: str(data.title, 150).trim(), body: str(data.body, 30000, true), updatedAt: new Date().toISOString() };
  database().prepare('INSERT INTO notes VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,body=excluded.body,updatedAt=excluded.updatedAt').run(note.id,note.title,note.body,note.updatedAt);
  return json({ note });
});
export const DELETE = endpoint(request => {
  const id = identifier(new URL(request.url).searchParams.get('id'));
  return json({ deleted: Number(database().prepare('DELETE FROM notes WHERE id=?').run(id).changes) > 0 });
});
