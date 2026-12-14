import { randomUUID } from "node:crypto";
import { database } from "./db";
import { identifier, InputError, str, record } from "./http";
import { isCourseTrack, locateCourseBlock } from "../content/course";
import { tracks } from "../content/catalog";
import { manualWorks } from "../content/manuals";

export type Scope = {
  trackId: "cpp" | "frontend" | "devops" | "general";
  lessonId: string;
};
export function checkedScope(track: unknown, lesson: unknown): Scope {
  const lessonId =
    lesson === undefined || lesson === "" ? "" : identifier(lesson);
  if (track === "general" && !lessonId) return { trackId: "general", lessonId };
  if (!isCourseTrack(track))
    throw new InputError("Проверь направление разговора");
  if (
    lessonId &&
    !locateCourseBlock(track, lessonId) &&
    !manualWorks.some((w) => w.track === track && w.id === lessonId) &&
    !tracks.some(
      (t) => t.id === track && t.lessons.some((l) => l.id === lessonId),
    )
  )
    throw new InputError("Такого занятия нет в выбранном направлении");
  return { trackId: track, lessonId };
}

export function checkedTitle(value: unknown) {
  return str(value, 100).trim().replace(/\s+/gu, " ");
}
export function findSession(id: unknown, scope?: Scope) {
  const record = database()
    .prepare("SELECT * FROM mentor_sessions WHERE id=?")
    .get(identifier(id));
  if (
    !record ||
    (scope &&
      (record.trackId !== scope.trackId || record.lessonId !== scope.lessonId))
  )
    throw new InputError("Разговор не найден в этой теме", 404);
  // Expose only this lesson when returning to the standalone mentor.
  // Never ship the full curriculum or its answer keys in the chat bundle.
  const lesson = locateCourseBlock(record.trackId, record.lessonId);
  return {
    ...record,
    topic: lesson
      ? {
          track: lesson.module.track,
          lessonId: lesson.block.id,
          title: lesson.block.title,
          module: lesson.module.title,
          task: lesson.block.practice.task.slice(0, 1000),
          theory: [
            ...lesson.block.theory.slice(0, 10),
            lesson.block.example.code,
          ].map((line) => line.slice(0, 1800)),
        }
      : undefined,
  };
}

export function newSession(scope: Scope, model: string, title: string) {
  const id = randomUUID();
  const stamp = new Date().toISOString();
  database()
    .prepare(
      `INSERT INTO mentor_sessions (id,title,model,trackId,lessonId,createdAt,updatedAt,openedAt)
   VALUES (?,?,?,?,?,?,?,(SELECT COALESCE(MAX(openedAt),0)+1 FROM mentor_sessions))`,
    )
    .run(
      id,
      checkedTitle(title),
      model,
      scope.trackId,
      scope.lessonId,
      stamp,
      stamp,
    );
  return id;
}

export function pageMessages(id: string, before: number, limit = 24) {
  const rows = database()
    .prepare(
      `
    SELECT m.id, m.role, m.content, m.model, m.status, m.createdAt
    FROM mentor_membership a JOIN mentor_messages m ON a.messageId=m.id
    WHERE a.sessionId=? AND a.messageId < ? ORDER BY a.messageId DESC LIMIT ?
  `,
    )
    .all(id, before, limit + 1);
  return {
    messages: rows.slice(0, limit).reverse(),
    more: rows.length > limit,
  };
}

type Exchange = { role: "user" | "assistant"; content: string };
export function transientHistory(raw: unknown) {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > 8 || raw.length % 2)
    throw new InputError("Проверь пары сообщений временного чата");
  return raw.map((entry, i) => {
    const row = record(entry);
    const role = i % 2 === 0 ? "user" : "assistant";
    if (row.role !== role)
      throw new InputError("Проверь порядок реплик временного чата");
    return { role, content: str(row.content, 1400), status: "complete" };
  });
}

export function boundedHistory(
  id: string | undefined,
  budget: number,
  retry = false,
  recent: ReturnType<typeof transientHistory> = [],
) {
  // Always traverse pairs, including on an aborted turn. Never use a partial
  // answer or treat an untrusted message as a system instruction.
  const saved = id
    ? pageMessages(id, Number.MAX_SAFE_INTEGER, 18).messages
    : [];
  const log = [...saved, ...recent].slice(-18);
  const kept: Exchange[] = [];
  for (let i = log.length - (retry ? 3 : 1); i >= 1 && budget > 80; i -= 2) {
    const user = log[i - 1],
      reply = log[i];
    if (
      user.role !== "user" ||
      reply.role !== "assistant" ||
      user.status !== "complete" ||
      reply.status !== "complete"
    )
      continue;
    const question = String(user.content),
      answer = String(reply.content);
    const cut = (text: string, length: number) =>
      text.length > length ? text.slice(0, length - 1) + "…" : text;
    const q = cut(question, Math.min(800, Math.floor(budget * 0.44)));
    const a = cut(answer, Math.min(1600, budget - q.length));
    kept.unshift(
      { role: "user", content: q },
      { role: "assistant", content: a },
    );
    budget -= q.length + a.length + 32;
  }
  return kept;
}

export function removeSession(id: string) {
  const db = database();
  db.exec("BEGIN IMMEDIATE");
  try {
    findSession(id);
    db.prepare(
      `DELETE FROM mentor_messages WHERE id IN (SELECT messageId FROM mentor_membership WHERE sessionId=?)`,
    ).run(id);
    db.prepare("DELETE FROM mentor_sessions WHERE id=?").run(id);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
