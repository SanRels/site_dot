import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { POST as attempt } from "../src/app/api/attempt/route";
import { GET as state } from "../src/app/api/state/route";
import { POST as saveNote } from "../src/app/api/notes/route";
import { tracks } from "../src/content/catalog";

const base = "http://127.0.0.1:3109";
const post = (path: string, value: unknown) =>
  new Request(base + path, {
    method: "POST",
    headers: { "content-type": "application/json", origin: base },
    body: JSON.stringify(value),
  });

test("SQLite migration persists attempts and notes; invalid choices do not create attempts", async () => {
  const temp = mkdtempSync(join(tmpdir(), "academy-api-test-"));
  const file = join(temp, "app.sqlite");
  process.env.ACADEMY_DB_PATH = file;
  try {
    const track = tracks[0],
      lesson = track.lessons[0];
    const fields = { trackId: track.id, lessonId: lesson.id };
    assert.equal(
      (await attempt(post("/api/attempt", { ...fields, choice: -1 }))).status,
      400,
    );
    const wrong = (lesson.exercise.answer + 1) % lesson.exercise.choices.length;
    assert.equal(
      (
        await (
          await attempt(post("/api/attempt", { ...fields, choice: wrong }))
        ).json()
      ).correct,
      false,
    );
    assert.deepEqual(
      (await (await state(new Request(base + "/api/state"))).json()).completed,
      [],
    );
    assert.equal(
      (
        await (
          await attempt(
            post("/api/attempt", { ...fields, choice: lesson.exercise.answer }),
          )
        ).json()
      ).correct,
      true,
    );
    assert.deepEqual(
      (await (await state(new Request(base + "/api/state"))).json()).completed,
      [lesson.id],
    );
    assert.equal(
      (await saveNote(post("/api/notes", { title: "Тест", body: "Заметка" })))
        .status,
      200,
    );
    const reopened = new DatabaseSync(file, { readOnly: true });
    try {
      assert.equal(
        reopened.prepare("PRAGMA user_version").get()?.user_version,
        1,
      );
      assert.equal(
        reopened.prepare("SELECT count(*) AS n FROM attempts").get()?.n,
        2,
      );
      assert.equal(
        reopened.prepare("SELECT body FROM notes").get()?.body,
        "Заметка",
      );
    } finally {
      reopened.close();
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});
