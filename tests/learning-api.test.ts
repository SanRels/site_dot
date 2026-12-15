import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { POST as attempt } from "../src/app/api/attempt/route";
import { GET as state } from "../src/app/api/state/route";
import { POST as saveNote } from "../src/app/api/notes/route";
import { GET as runtime } from "../src/app/api/runtime/route";
import { POST as restore } from "../src/app/api/backup/route";
import { tracks } from "../src/content/catalog";

const base = "http://127.0.0.1:3109";
const host = { host: new URL(base).host };
const getState = () => new Request(base + "/api/state", { headers: host });
const post = (path: string, value: unknown) =>
  new Request(base + path, {
    method: "POST",
    headers: { "content-type": "application/json", origin: base, ...host },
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
    assert.deepEqual((await (await state(getState())).json()).completed, []);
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
    assert.deepEqual((await (await state(getState())).json()).completed, [
      lesson.id,
    ]);
    assert.equal(
      (await saveNote(post("/api/notes", { title: "Тест", body: "Заметка" })))
        .status,
      200,
    );
    const imported = tracks[1].lessons[0];
    const raw = JSON.stringify({
      version: 1,
      notes: [],
      cards: [],
      settings: [],
      attempts: [
        {
          trackId: tracks[1].id,
          lessonId: imported.id,
          choice: imported.exercise.answer,
          correct: 1,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ],
    });
    const preview = await restore(
      post("/api/backup", { action: "preview", backup: raw }),
    );
    assert.equal(preview.status, 200);
    const proposal = await preview.json();
    assert.deepEqual(proposal.summary.attempts, { add: 1, skip: 0 });
    const noWrites = new DatabaseSync(file, { readOnly: true });
    try {
      assert.equal(
        noWrites.prepare("SELECT count(*) AS n FROM imported_attempts").get()
          ?.n,
        0,
      );
    } finally {
      noWrites.close();
    }
    const changed = await restore(
      post("/api/backup", {
        action: "apply",
        backup: raw + " ",
        token: proposal.token,
      }),
    );
    assert.equal(changed.status, 409);
    const applied = await restore(
      post("/api/backup", {
        action: "apply",
        backup: raw,
        token: proposal.token,
      }),
    );
    assert.equal(applied.status, 200);
    assert.deepEqual((await (await state(getState())).json()).completed, [
      lesson.id,
    ]);
    const reopened = new DatabaseSync(file, { readOnly: true });
    try {
      assert.equal(
        reopened.prepare("PRAGMA user_version").get()?.user_version,
        4,
      );
      assert.equal(
        reopened.prepare("SELECT count(*) AS n FROM attempts").get()?.n,
        2,
      );
      assert.equal(
        reopened.prepare("SELECT count(*) AS n FROM imported_attempts").get()
          ?.n,
        1,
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

test("локальные API отвергают мутирующие запросы без доверенного Origin", async () => {
  const request = (origin?: string) =>
    new Request(base + "/api/attempt", {
      method: "POST",
      headers: {
        ...host,
        "content-type": "application/json",
        ...(origin ? { origin } : {}),
      },
      body: "{}",
    });
  assert.equal((await attempt(request())).status, 403);
  assert.equal((await attempt(request("https://example.org"))).status, 403);
  const cross = new Request(base + "/api/runtime", {
    headers: { ...host, "sec-fetch-site": "cross-site" },
  });
  assert.equal((await runtime(cross)).status, 403);
});
