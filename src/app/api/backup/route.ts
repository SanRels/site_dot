import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { isCourseTrack } from '@/content/track-scope';
import { database } from '../../../server/db';
import { body, endpoint, identifier, InputError, record, str, json } from '../../../server/http';

const maxBackupBytes = 1048576;
const restoreProcess = globalThis as typeof globalThis & { devAcademyRestoreKey?: Buffer };
const tokenKey = restoreProcess.devAcademyRestoreKey ??= randomBytes(32);
const digest = (value:string) => createHash('sha256').update(value).digest('hex');
const signature = (hash:string, expiration:string) => createHmac('sha256',tokenKey).update(hash+':'+expiration).digest();
function date(value:unknown) {
  const text = str(value,24);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(text) || !Number.isFinite(Date.parse(text)) || new Date(text).toISOString()!==text) throw new InputError('Некорректная дата в резервной копии');
  return text;
}
function list(value:unknown, max:number) {
  if (!Array.isArray(value) || value.length > max) throw new InputError('Некорректный набор данных в резервной копии');
  return value as unknown[];
}
function integer(value:unknown,max:number) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value<0 || value>max) throw new InputError('Некорректное число в резервной копии');
  return value;
}
function parse(raw:string) {
  let src:Record<string,unknown>;
  try { src=record(JSON.parse(raw)); } catch { throw new InputError('Файл не является резервной копией JSON'); }
  if(src.version!==1) throw new InputError('Поддерживаются только резервные копии версии 1');
  return {
    notes:list(src.notes,5000).map(value=>{ const n=record(value); return {id:identifier(n.id),title:str(n.title,150),body:str(n.body,30000,true),updatedAt:date(n.updatedAt)}; }),
    cards:list(src.cards,5000).map(value=>{ const n=record(value); if(n.trackId!==undefined && n.trackId!==null && !isCourseTrack(n.trackId)) throw new InputError('Неизвестное направление карточки'); return {id:identifier(n.id),trackId:typeof n.trackId==='string'?n.trackId:null,front:str(n.front,1000),back:str(n.back,5000),dueAt:date(n.dueAt),streak:integer(n.streak,6),lastReviewedAt:n.lastReviewedAt===null?null:date(n.lastReviewedAt)}; }),
    settings:list(src.settings,300).map(value=>{ const n=record(value), key=str(n.key,50); if(!/^[a-zA-Z][a-zA-Z0-9_-]{0,49}$/.test(key)) throw new InputError('Некорректное имя настройки'); const rawValue=str(n.value,2000); let v:unknown; try{v=JSON.parse(rawValue);}catch{throw new InputError('Некорректное значение настройки');} if(!(['boolean','string','number'].includes(typeof v)) || (typeof v==='string' && v.length>300) || (typeof v==='number' && !Number.isFinite(v))) throw new InputError('Некорректное значение настройки'); return {id:key,value:JSON.stringify(v)}; }),
    attempts:list(src.attempts,10000).map(value=>{ const n=record(value); const trackId=identifier(n.trackId), lessonId=identifier(n.lessonId), choice=integer(n.choice,10000), correct=integer(n.correct,1), createdAt=date(n.createdAt); return {id:digest(JSON.stringify([trackId,lessonId,choice,correct,createdAt])),trackId,lessonId,choice,correct,createdAt}; }),
  };
}
export const GET = endpoint(() => {
  const db = database();
  return new Response(JSON.stringify({
    version:1,
    notes:db.prepare('SELECT * FROM notes ORDER BY updatedAt,id').all(),
    cards:db.prepare('SELECT c.*,t.trackId FROM cards c LEFT JOIN card_tracks t ON t.cardId=c.id ORDER BY c.dueAt,c.id').all(),
    attempts:db.prepare('SELECT trackId,lessonId,choice,correct,createdAt FROM attempts UNION ALL SELECT trackId,lessonId,choice,reportedCorrect AS correct,createdAt FROM imported_attempts ORDER BY createdAt').all(),
    settings:db.prepare('SELECT * FROM settings ORDER BY key').all(),
  }),{headers:{'content-type':'application/json','content-disposition':'attachment; filename="dev-academy-backup.json"','cache-control':'no-store'}});
});
export const POST = endpoint(async request => {
  const payload=await body(request,maxBackupBytes*7);
  const raw=str(payload.backup,maxBackupBytes);
  if(Buffer.byteLength(raw,'utf8')>maxBackupBytes) throw new InputError('Копия превышает 1 МиБ',413);
  const hash=digest(raw);
  if(payload.action==='apply') {
    const token=str(payload.token,100);
    const match=/^(\d{13})\.([0-9a-f]{64})$/.exec(token);
    if(!match || Number(match[1]) < Date.now() || !timingSafeEqual(Buffer.from(match[2],'hex'),signature(hash,match[1]))) throw new InputError('Файл изменился или подтверждение истекло. Проверь копию снова.',409);
  } else if(payload.action!=='preview') throw new InputError('Сначала проверь копию перед восстановлением');
  const data=parse(raw), db=database();
  const applying=payload.action==='apply';
  if (applying) db.exec('BEGIN IMMEDIATE');
  try {
    function merge<T extends {id:string}>(rows:T[], exists:(row:T)=>boolean, insert:(row:T)=>void) {
      const known=new Set<string>();
      let add=0,skip=0;
      for(const row of rows) {
        if(known.has(row.id)||exists(row)) { skip++; continue; }
        known.add(row.id);
        if(applying) insert(row);
        add++;
      }
      return {add,skip};
    }
    const seenNote=db.prepare('SELECT 1 FROM notes WHERE id=?'), addNote=db.prepare('INSERT INTO notes VALUES(?,?,?,?)');
    const seenCard=db.prepare('SELECT 1 FROM cards WHERE id=?'), addCard=db.prepare('INSERT INTO cards(id,front,back,streak,dueAt,lastReviewedAt) VALUES(?,?,?,?,?,?)');
    const addCardTrack=db.prepare('INSERT INTO card_tracks (cardId,trackId) VALUES (?,?)');
    const seenSetting=db.prepare('SELECT 1 FROM settings WHERE key=?'), addSetting=db.prepare('INSERT INTO settings (key,value) VALUES (?,?)');
    const seenArchive=db.prepare('SELECT 1 FROM imported_attempts WHERE fingerprint=?'), seenAttempt=db.prepare('SELECT 1 FROM attempts WHERE lessonId=? AND createdAt=? AND trackId=? AND choice=? AND correct=? LIMIT 1'), addAttempt=db.prepare('INSERT INTO imported_attempts VALUES (?,?,?,?,?,?)');
    const summary={
      notes:merge(data.notes,n=>Boolean(seenNote.get(n.id)),n=>{addNote.run(n.id,n.title,n.body,n.updatedAt);}),
      cards:merge(data.cards,c=>Boolean(seenCard.get(c.id)),c=>{addCard.run(c.id,c.front,c.back,c.streak,c.dueAt,c.lastReviewedAt); if(c.trackId) addCardTrack.run(c.id,c.trackId);}),
      // A portable JSON file cannot grant consent on the receiving computer.
      // Count the exclusions in both the preview and the transactional merge.
      settings:merge(data.settings,
        s=>s.id.startsWith('lab_') || s.id==='localMentorEnabled' || s.id==='mentorHistory' || Boolean(seenSetting.get(s.id)),
        s=>{addSetting.run(s.id,s.value);}),
      attempts:merge(data.attempts,a=>Boolean(seenArchive.get(a.id)||seenAttempt.get(a.lessonId,a.createdAt,a.trackId,a.choice,a.correct)),a=>{addAttempt.run(a.id,a.trackId,a.lessonId,a.choice,a.correct,a.createdAt);}),
    };
    if (applying) { db.exec('COMMIT'); return json({summary}); }
    const expiration=String(Date.now()+300000);
    return json({summary,token:expiration+'.'+signature(hash,expiration).toString('hex')});
  } catch(error) {
    if(applying) db.exec('ROLLBACK');
    throw error;
  }
});
