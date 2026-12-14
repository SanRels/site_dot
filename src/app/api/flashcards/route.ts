import { randomUUID } from "node:crypto";
import { isCourseTrack } from "@/content/track-scope";
import { database } from "../../../server/db";
import {
  body,
  endpoint,
  identifier,
  json,
  str,
  InputError,
} from "../../../server/http";

const intervals = [0, 1, 3, 7, 14, 30, 60];
const select =
  "SELECT c.*,t.trackId FROM cards c LEFT JOIN card_tracks t ON t.cardId=c.id";
function scope(value: unknown) {
  if (value === undefined || value === null || value === "personal")
    return null;
  if (!isCourseTrack(value))
    throw new InputError("Неизвестное направление карточки");
  return value;
}
export const GET = endpoint((request) => {
  const raw = new URL(request.url).searchParams.get("track");
  const track = scope(raw);
  const db = database();
  const limit = " ORDER BY c.dueAt LIMIT 1000";
  const cards =
    raw === null
      ? db.prepare(select + limit).all()
      : track
        ? db.prepare(select + " WHERE t.trackId=?" + limit).all(track)
        : db.prepare(select + " WHERE t.trackId IS NULL" + limit).all();
  return json({ cards });
});
export const POST = endpoint(async (request) => {
  const data = await body(request, 16384),
    db = database();
  const trackId = scope(data.track);
  if (data.action === "review") {
    const id = identifier(data.id),
      rating = data.rating;
    if (rating !== "again" && rating !== "hard" && rating !== "good")
      throw new InputError("Выбери одну из оценок повторения");
    const current = db.prepare(select + " WHERE c.id=?").get(id);
    if (!current || (data.track !== undefined && current.trackId !== trackId))
      throw new InputError("Карточка не найдена в этом направлении", 404);
    const streak =
      rating === "again"
        ? 0
        : rating === "hard"
          ? Math.max(1, Number(current.streak) - 1)
          : Math.min(intervals.length - 1, Number(current.streak) + 1);
    const now = Date.now(),
      minutes = streak === 0 ? 10 : intervals[streak] * 1440;
    const dueAt = new Date(now + minutes * 60000).toISOString(),
      lastReviewedAt = new Date(now).toISOString();
    db.prepare(
      "UPDATE cards SET streak=?,dueAt=?,lastReviewedAt=? WHERE id=?",
    ).run(streak, dueAt, lastReviewedAt, id);
    return json({ card: { ...current, streak, dueAt, lastReviewedAt } });
  }
  const front = str(data.front, 1000),
    back = str(data.back, 5000),
    id = randomUUID(),
    dueAt = new Date().toISOString();
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("INSERT INTO cards(id,front,back,dueAt) VALUES(?,?,?,?)").run(
      id,
      front,
      back,
      dueAt,
    );
    if (trackId)
      db.prepare("INSERT INTO card_tracks(cardId,trackId) VALUES(?,?)").run(
        id,
        trackId,
      );
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  return json({ card: { id, front, back, dueAt, streak: 0, trackId } });
});
export const DELETE = endpoint((request) => {
  const id = identifier(new URL(request.url).searchParams.get("id"));
  return json({
    deleted:
      Number(
        database().prepare("DELETE FROM cards WHERE id=?").run(id).changes,
      ) > 0,
  });
});
