import { expect, test } from "@playwright/test";
import { tracks } from "../src/content/catalog";

test("проверка копии ничего не записывает, слияние сохраняет существующую запись", async ({
  request,
  baseURL,
}) => {
  const headers = { origin: new URL(baseURL!).origin };
  const existing = await request.post("/api/notes", {
    headers,
    data: { title: "Заметка для проверки слияния", body: "Исходное значение." },
  });
  expect(existing.ok()).toBeTruthy();
  const existingId = (await existing.json()).note.id;
  const newId = "qa-import-" + Date.now();
  const make = (name: string, body: string) => ({
    id: name,
    title: "Импорт",
    body,
    updatedAt: "2026-01-01T00:00:00.000Z",
  });
  const importedTrack = tracks.find((track) => track.id === "frontend")!;
  const importedLesson = importedTrack.lessons[0];
  const backup = JSON.stringify({
    version: 1,
    notes: [
      make(existingId, "Не заменять."),
      make(newId, "Добавленная запись."),
    ],
    cards: [],
    settings: [],
    attempts: [
      {
        trackId: importedTrack.id,
        lessonId: importedLesson.id,
        choice: importedLesson.exercise.answer,
        correct: 1,
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ],
  });
  const preview = await request.post("/api/backup", {
    headers,
    data: { action: "preview", backup },
  });
  expect(preview.ok()).toBeTruthy();
  const planned = await preview.json();
  expect(planned.summary.notes).toEqual({ add: 1, skip: 1 });
  const notes = async () =>
    (await (await request.get("/api/notes")).json()).notes as {
      id: string;
      body: string;
    }[];
  expect((await notes()).find((note) => note.id === newId)).toBeUndefined();
  const changed = await request.post("/api/backup", {
    headers,
    data: { action: "apply", backup: backup + " ", token: planned.token },
  });
  expect(changed.status()).toBe(409);
  expect((await notes()).find((note) => note.id === newId)).toBeUndefined();
  const apply = await request.post("/api/backup", {
    headers,
    data: { action: "apply", backup, token: planned.token },
  });
  expect(apply.ok()).toBeTruthy();
  const applied = await apply.json();
  expect(applied.summary.notes).toEqual({ add: 1, skip: 1 });
  expect(applied.summary.attempts).toEqual({ add: 1, skip: 0 });
  const state = await (await request.get("/api/state")).json();
  expect(state.completed).not.toContain(importedLesson.id);
  const merged = await notes();
  expect(merged.find((note) => note.id === existingId)?.body).toBe(
    "Исходное значение.",
  );
  expect(merged.find((note) => note.id === newId)?.body).toBe(
    "Добавленная запись.",
  );
});
