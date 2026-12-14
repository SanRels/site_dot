import { database } from "../../../server/db";
import { InputError } from "../../../server/http";

// Commit the pair before inference. A crash or killed server leaves the
// last checkpoint explicitly incomplete, never an invented finished answer.
export function beginTurn(model: string, message: string) {
  const db = database();
  const stamp = new Date().toISOString();
  const update = db.prepare(`UPDATE mentor_messages SET content=?, status=?
    WHERE id=? AND createdAt=? AND role='assistant' AND status='interrupted'`);
  db.exec("BEGIN IMMEDIATE");
  try {
    const preference = db
      .prepare("SELECT value FROM settings WHERE key='mentorHistory'")
      .get();
    if (preference && preference.value !== "true") {
      db.exec("COMMIT");
      return;
    }
    const add = db.prepare(
      "INSERT INTO mentor_messages(role,content,model,status,createdAt) VALUES(?,?,?,?,?)",
    );
    add.run("user", message, model, "complete", stamp);
    const { lastInsertRowid } = add.run(
      "assistant",
      "",
      model,
      "interrupted",
      stamp,
    );
    db.exec("COMMIT");
    return (content: string, status: "complete" | "error" | "interrupted") => {
      // Never reinsert a row removed by the user in a different tab.
      update.run(content, status, lastInsertRowid, stamp);
    };
  } catch {
    db.exec("ROLLBACK");
    throw new InputError(
      "Не удалось сохранить вопрос в локальной истории",
      500,
    );
  }
}
