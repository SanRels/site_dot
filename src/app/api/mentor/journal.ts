import { database } from "../../../server/db";
import { InputError } from "../../../server/http";
import {
  findSession,
  newSession,
  type Scope,
} from "../../../server/mentor-session";

// Commit the pair before inference. A crash or killed server leaves the
// last checkpoint explicitly incomplete, never an invented finished answer.
export function beginTurn(
  model: string,
  message: string,
  scope?: Scope,
  existingId?: string,
) {
  const db = database();
  const stamp = new Date().toISOString();
  db.exec("BEGIN IMMEDIATE");
  try {
    const preference = db
      .prepare("SELECT value FROM settings WHERE key='mentorHistory'")
      .get();
    if (preference && preference.value !== "true") {
      db.exec("COMMIT");
      return;
    }
    if (existingId) findSession(existingId, scope);
    const sessionId =
      existingId ??
      (scope
        ? newSession(scope, model, message.trim().slice(0, 72))
        : undefined);
    const add = db.prepare(
      "INSERT INTO mentor_messages(role,content,model,status,createdAt) VALUES(?,?,?,?,?)",
    );
    const first = add.run("user", message, model, "complete", stamp);
    const { lastInsertRowid } = add.run(
      "assistant",
      "",
      model,
      "interrupted",
      stamp,
    );
    if (sessionId) {
      db.prepare(
        `INSERT INTO mentor_membership (messageId,sessionId) VALUES (?,?),(?,?)`,
      ).run(first.lastInsertRowid, sessionId, lastInsertRowid, sessionId);
      db.prepare(
        `UPDATE mentor_sessions SET model=?,updatedAt=?, openedAt=(SELECT MAX(openedAt)+1 FROM mentor_sessions) WHERE id=?`,
      ).run(model, stamp, sessionId);
    }
    const update = db.prepare(`UPDATE mentor_messages SET content=?, status=?
     WHERE id=? AND createdAt=? AND role='assistant' AND status='interrupted'
       AND COALESCE((SELECT sessionId FROM mentor_membership WHERE messageId=mentor_messages.id),'')=?`);
    db.exec("COMMIT");
    return {
      sessionId,
      write(content: string, status: "complete" | "error" | "interrupted") {
        // Never reinsert a row removed by the user in a different tab.
        update.run(content, status, lastInsertRowid, stamp, sessionId ?? "");
      },
    };
  } catch (e) {
    db.exec("ROLLBACK");
    if (e instanceof InputError) throw e;
    throw new InputError(
      "Не удалось сохранить вопрос в локальной истории",
      500,
    );
  }
}
