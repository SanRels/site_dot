import { database } from "../../../../server/db";
import {
  body,
  endpoint,
  identifier,
  InputError,
  json,
  str,
} from "../../../../server/http";
import {
  checkedScope,
  checkedTitle,
  findSession,
  newSession,
  pageMessages,
  removeSession,
} from "../../../../server/mentor-session";

export const GET = endpoint((request) => {
  const params = new URL(request.url).searchParams;
  const scope =
    params.has("trackId") || params.has("lessonId")
      ? checkedScope(params.get("trackId"), params.get("lessonId") ?? "")
      : undefined;
  if (params.has("id")) {
    const id = identifier(params.get("id"));
    const before = Number(params.get("before") ?? Number.MAX_SAFE_INTEGER);
    if (!Number.isSafeInteger(before) || before < 1)
      throw new InputError("Неверная граница истории");
    return json({
      session: findSession(id, scope),
      ...pageMessages(id, before),
    });
  }
  const db = database();
  // Search titles *and* messages, not just the loaded page. SQLite lower()
  // without ICU only folds ASCII; register a bounded Russian predicate.
  const q = str(params.get("q") ?? "", 120, true)
    .trim()
    .toLocaleLowerCase("ru");
  const offset = Number(params.get("offset") ?? 0);
  if (!Number.isSafeInteger(offset) || offset < 0)
    throw new InputError("Неверный номер страницы");
  if (q)
    db.function("mentor_lower", { deterministic: true }, (x) =>
      String(x).toLocaleLowerCase("ru"),
    );
  const rows = db
    .prepare(
      `SELECT s.* FROM mentor_sessions s
    WHERE (? IS NULL OR (s.trackId=? AND s.lessonId=?))
    ${
      q
        ? `AND (instr(mentor_lower(s.title),?) OR EXISTS (
       SELECT 1 FROM mentor_membership a JOIN mentor_messages m ON m.id=a.messageId
       WHERE a.sessionId=s.id AND instr(mentor_lower(m.content),?)
    ))`
        : ""
    }
    ORDER BY s.openedAt DESC, s.id LIMIT 41 OFFSET ?`,
    )
    .all(
      scope?.trackId ?? null,
      scope?.trackId ?? null,
      scope?.lessonId ?? null,
      ...(q ? [q, q] : []),
      offset,
    );
  return json({ sessions: rows.slice(0, 40), more: rows.length > 40 });
});

export const POST = endpoint(async (request) => {
  const data = await body(request, 4096);
  const scope =
    data.trackId !== undefined || data.lessonId !== undefined
      ? checkedScope(data.trackId, data.lessonId)
      : undefined;
  const db = database();
  if (data.action === "create") {
    if (!scope) throw new InputError("Выбери направление разговора");
    const model = str(data.model, 120, true);
    if (model && !/^[\w./:-]+$/.test(model))
      throw new InputError("Проверь имя модели");
    const id = newSession(scope, model, checkedTitle(data.title));
    return json({ session: findSession(id) });
  }
  const id = identifier(data.id);
  findSession(id, scope);
  if (data.action === "open") {
    db.prepare(
      "UPDATE mentor_sessions SET openedAt=(SELECT MAX(openedAt)+1 FROM mentor_sessions) WHERE id=?",
    ).run(id);
    return json({
      session: findSession(id),
      ...pageMessages(id, Number.MAX_SAFE_INTEGER),
    });
  }
  if (data.action === "model") {
    const name = str(data.model, 120);
    if (!/^[\w./:-]+$/.test(name)) throw new InputError("Проверь имя модели");
    db.prepare("UPDATE mentor_sessions SET model=?,updatedAt=? WHERE id=?").run(
      name,
      new Date().toISOString(),
      id,
    );
    return json({ session: findSession(id) });
  }
  if (data.action === "rename") {
    db.prepare("UPDATE mentor_sessions SET title=?,updatedAt=? WHERE id=?").run(
      checkedTitle(data.title),
      new Date().toISOString(),
      id,
    );
    return json({ session: findSession(id) });
  }
  throw new InputError("Неизвестное действие с разговором");
});

export const DELETE = endpoint(async (request) => {
  const data = await body(request, 1024);
  const id = identifier(data.id);
  if (data.confirm !== true)
    throw new InputError("Подтверди удаление разговора");
  if (data.trackId !== undefined || data.lessonId !== undefined)
    findSession(id, checkedScope(data.trackId, data.lessonId));
  removeSession(id);
  return json({ ok: true });
});
