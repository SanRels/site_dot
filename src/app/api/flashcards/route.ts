import { randomUUID } from 'node:crypto';
import { database } from '../../../server/db';
import { body, endpoint, identifier, json, str, InputError } from '../../../server/http';
const intervals = [0,1,3,7,14,30,60];
export const GET = endpoint(() => {
  const cards = database().prepare('SELECT * FROM cards ORDER BY dueAt LIMIT 1000').all();
  return json({cards});
});
export const POST = endpoint(async request => {
  const data = await body(request,16384), db = database();
  if (data.action === 'review') {
    const id = identifier(data.id), rating = data.rating;
    if (rating !== 'again' && rating !== 'hard' && rating !== 'good') throw new InputError('Выбери одну из оценок повторения');
    const current = db.prepare('SELECT * FROM cards WHERE id=?').get(id);
    if (!current) throw new InputError('Карточка не найдена',404);
    const streak = rating === 'again' ? 0 : rating === 'hard' ? Math.max(1,Number(current.streak)-1) : Math.min(intervals.length-1,Number(current.streak)+1);
    const now = Date.now(), minutes = streak === 0 ? 10 : intervals[streak]*1440;
    const dueAt = new Date(now + minutes*60000).toISOString(), lastReviewedAt = new Date(now).toISOString();
    db.prepare('UPDATE cards SET streak=?,dueAt=?,lastReviewedAt=? WHERE id=?').run(streak,dueAt,lastReviewedAt,id);
    return json({card:{...current,streak,dueAt,lastReviewedAt}});
  }
  const front = str(data.front,1000), back = str(data.back,5000), id = randomUUID(), dueAt = new Date().toISOString();
  db.prepare('INSERT INTO cards(id,front,back,dueAt) VALUES(?,?,?,?)').run(id,front,back,dueAt);
  return json({card:{id,front,back,dueAt,streak:0}});
});
export const DELETE = endpoint(request => {
  const id = identifier(new URL(request.url).searchParams.get('id'));
  return json({deleted:Number(database().prepare('DELETE FROM cards WHERE id=?').run(id).changes)>0});
});
