// Run separately after npm run build: node --import tsx --test tests/durability.restart.ts
// Every server and every browser is closed before the next one is started.
// All fixtures, automatic snapshots and recovery targets live in one temporary folder.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { chromium, expect, type Page } from "@playwright/test";
import { projects, tracks } from "../src/content/catalog";

const project = projects[0];
const lesson = tracks[0].lessons[0];
const lessonPath = "/learn/cpp/" + lesson.id;
const source = "int savedMarker = 17;";
const html = "<main><h1>Проверка автосохранения</h1></main>";
const note = "Заметка о компоновке";
const workingCopy = "Следующий шаг: разобрать пустой ввод";
const question = "Какие бывают единицы трансляции?";
const oldNote = "До обновления";
const reviewDraft = "Незавершённый вопрос";

// Frozen schema from v2: do not call current migration code to make old data.
function seedV2(file: string) {
  const db = new DatabaseSync(file);
  try {
    db.exec(`
      CREATE TABLE attempts(id INTEGER PRIMARY KEY, trackId TEXT NOT NULL, lessonId TEXT NOT NULL, choice INTEGER NOT NULL CHECK(choice>=0), correct INTEGER NOT NULL CHECK(correct IN (0,1)), createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
      CREATE INDEX attempt_lesson ON attempts(lessonId, correct);
      CREATE TABLE notes(id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, updatedAt TEXT NOT NULL);
      CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE cards(id TEXT PRIMARY KEY, front TEXT NOT NULL, back TEXT NOT NULL, streak INTEGER NOT NULL DEFAULT 0, dueAt TEXT NOT NULL, lastReviewedAt TEXT);
      CREATE TABLE imported_attempts(fingerprint TEXT PRIMARY KEY, trackId TEXT NOT NULL, lessonId TEXT NOT NULL, choice INTEGER NOT NULL CHECK(choice>=0), reportedCorrect INTEGER NOT NULL CHECK(reportedCorrect IN (0,1)), createdAt TEXT NOT NULL);
      PRAGMA user_version=2;
      INSERT INTO settings VALUES ('editorFont','18');
    `);
    db.prepare("INSERT INTO notes VALUES(?,?,?,?)").run(
      "prior",
      "Конспект",
      oldNote,
      "2025-01-01T00:00:00.000Z",
    );
  } finally {
    db.close();
  }
}

function environment(file: string) {
  return {
    ...process.env,
    ACADEMY_DB_PATH: file,
    ACADEMY_RUNTIME_ENABLED: "0",
    ACADEMY_OLLAMA: "0",
    XDG_DATA_HOME: dirname(file),
    NEXT_TELEMETRY_DISABLED: "1",
    NODE_ENV: "production" as const,
  };
}

async function withStudio(file: string, step: (page: Page) => Promise<void>) {
  const probe = createServer();
  probe.listen(0, "127.0.0.1");
  await once(probe, "listening");
  const address = probe.address();
  assert(address && typeof address !== "string");
  probe.close();
  await once(probe, "close");
  const baseURL = "http://127.0.0.1:" + address.port;
  const server = spawn(
    process.execPath,
    [
      resolve("node_modules/next/dist/bin/next"),
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      String(address.port),
    ],
    { env: environment(file), stdio: ["ignore", "pipe", "inherit"] },
  );
  const stopped = once(server, "exit");
  let output = "";
  server.stdout.on("data", (chunk) => {
    output += chunk.toString();
  });
  try {
    await expect
      .poll(() => server.exitCode === null && output.includes("Ready"), {
        timeout: 30000,
        message: "next start не готов. Сначала выполните npm run build.",
      })
      .toBe(true);
    console.log("next start", server.pid, "→", baseURL);
    const browser = await chromium.launch({
      executablePath: process.env.ACADEMY_CHROMIUM,
    });
    try {
      const page = await browser.newPage({
        baseURL,
        viewport: { width: 1440, height: 900 },
        reducedMotion: "reduce",
      });
      assert.deepEqual(await page.context().storageState(), {
        cookies: [],
        origins: [],
      });
      page.setDefaultTimeout(15000);
      await step(page);
    } finally {
      await browser.close();
    }
  } finally {
    server.kill("SIGTERM");
    const force = setTimeout(() => server.kill("SIGKILL"), 10000);
    try {
      await stopped;
    } finally {
      clearTimeout(force);
    }
  }
}

async function read(page: Page, endpoint: string) {
  const response = await page.request.get("/api/" + endpoint);
  assert.equal(response.status(), 200, endpoint);
  return response.json();
}
async function draft(page: Page, key: string) {
  return (await read(page, "studio-state?key=" + encodeURIComponent(key)))
    .value;
}
async function replaceCode(page: Page, text: string) {
  await expect(page.locator(".monaco-editor:visible")).toBeVisible({
    timeout: 15000,
  });
  await page.getByRole("textbox", { name: "Редактор кода" }).focus();
  await page.keyboard.press("Control+A");
  await page.keyboard.press("Backspace");
  await page.keyboard.insertText(text);
}

async function fillWorkspace(page: Page) {
  await page.goto("/projects");
  const field = page.getByLabel("Черновик проекта: " + project.title);
  await field.fill(workingCopy);
  await page.getByRole("checkbox", { name: project.milestones[0] }).check();
  await expect
    .poll(() => draft(page, "project." + project.id))
    .toBe(workingCopy);
  await expect
    .poll(
      async () =>
        (await read(page, "state")).settings["p_" + project.id + "_0"],
    )
    .toBe(true);
  await page.goto("/review");
  const front = page.getByRole("textbox", { name: "Вопрос", exact: true });
  await front.fill(question);
  await page
    .getByLabel("Ответ", { exact: true })
    .fill("Исходный файл с включёнными заголовками.");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Добавить карточку");
  await click("Показать ответ");
  await click("Помню");
  await expect(page.getByText(/^Следующее повторение:/)).toBeVisible();
  await front.fill(reviewDraft);
  await expect
    .poll(() => draft(page, "review.new"))
    .toEqual({ front: reviewDraft, back: "" });
  await page.goto("/sandbox?track=frontend");
  await replaceCode(page, html);
  await expect
    .poll(() => draft(page, "sandbox.web.free"))
    .toMatchObject({ "index.html": html });
  await page.goto(lessonPath);
  const split = page.getByRole("separator", { name: "Ширина рабочей панели" });
  await split.press("End");
  await expect(split).toHaveAttribute("aria-valuenow", "55");
  for (const choice of [
    (lesson.exercise.answer + 1) % lesson.exercise.choices.length,
    lesson.exercise.answer,
  ]) {
    await page.getByRole("radio").nth(choice).check();
    await click("Проверить ответ");
    await expect(page.getByRole("status")).toContainText(
      choice === lesson.exercise.answer ? "Верно!" : /неверно/i,
    );
  }
  await click("Конспект");
  await page.getByLabel("Текст заметки").fill(note);
  await expect
    .poll(async () => (await read(page, "notes")).notes)
    .toContainEqual(
      expect.objectContaining({ body: note, id: "lesson-" + lesson.id }),
    );
  await click("Код");
  await replaceCode(page, source);
  await expect.poll(() => draft(page, "scratch." + lesson.id)).toBe(source);
  await expect
    .poll(async () => (await read(page, "state")).settings)
    .toMatchObject({
      lastSession: lessonPath,
      lastLesson: lessonPath,
      lessonPane: "code",
      lessonWidth: 55,
    });
}

async function checkWorkspace(page: Page) {
  const state = await read(page, "state");
  expect(state.completed).toEqual([lesson.id]);
  expect(state.attempts).toMatchObject([
    { lessonId: lesson.id, correct: true },
    { lessonId: lesson.id, correct: false },
  ]);
  expect(state.settings).toMatchObject({
    lastSession: lessonPath,
    lastLesson: lessonPath,
    editorFont: 18,
  });
  expect((await read(page, "notes")).notes).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ body: note }),
      expect.objectContaining({ body: oldNote }),
    ]),
  );
  const [card] = (await read(page, "flashcards")).cards;
  expect(card).toMatchObject({ front: question, streak: 1 });
  assert.equal(
    Date.parse(card.dueAt) - Date.parse(card.lastReviewedAt),
    86400000,
  );
  expect((await read(page, "mentor-history")).messages).toMatchObject([
    { content: "Вопрос из тестовой истории", role: "user" },
  ]);
  await page.goto("/");
  await expect(page).toHaveURL(new RegExp(lessonPath + "$"), {
    timeout: 15000,
  });
  await expect(
    page.getByRole("separator", { name: "Ширина рабочей панели" }),
  ).toHaveAttribute("aria-valuenow", "55");
  await expect(page.locator(".monaco-editor .view-lines")).toContainText(
    "savedMarker",
    { timeout: 15000 },
  );
  await page.getByRole("button", { name: "Конспект", exact: true }).click();
  await expect(page.getByLabel("Текст заметки")).toHaveValue(note);
  await page.goto("/projects");
  await expect(
    page.getByLabel("Черновик проекта: " + project.title),
  ).toHaveValue(workingCopy);
  await expect(
    page.getByRole("checkbox", { name: project.milestones[0] }),
  ).toBeChecked();
  await page.goto("/review");
  await expect(
    page.getByRole("textbox", { name: "Вопрос", exact: true }),
  ).toHaveValue(reviewDraft);
  await page.goto("/sandbox?track=frontend");
  await expect(
    page
      .frameLocator('iframe[title="Предпросмотр сайта"]')
      .getByRole("heading", { name: "Проверка автосохранения" }),
  ).toBeVisible();
}

test("v2 → v4, завершение процесса, чистый браузер, отдельное восстановление", async () => {
  const dir = mkdtempSync(join(tmpdir(), "academy-restart-"));
  const file = join(dir, "original.sqlite");
  const recovered = join(dir, "recovered.sqlite");
  try {
    seedV2(file);
    let name = "";
    await withStudio(file, async (page) => {
      expect((await read(page, "notes")).notes).toMatchObject([
        { body: oldNote },
      ]);
      const auto = readdirSync(join(dir, "backups")).find(
        (n) => n.includes("-auto-v2-") && n.endsWith(".sqlite"),
      );
      assert(auto, "Нет автокопии перед обновлением");
      const db = new DatabaseSync(file);
      try {
        assert.equal(db.prepare("PRAGMA user_version").get()?.user_version, 4);
        // Persistence of a fixture only, not a live inference test.
        db.prepare(
          "INSERT INTO mentor_messages(role,content,model,status,createdAt) VALUES(?,?,?,?,?)",
        ).run(
          "user",
          "Вопрос из тестовой истории",
          "fixture",
          "complete",
          new Date().toISOString(),
        );
      } finally {
        db.close();
      }
      await fillWorkspace(page);
      const response = await page.request.post("/api/snapshots", {
        headers: { origin: new URL(page.url()).origin },
        data: {},
      });
      assert.equal(response.status(), 201);
      const meta = await response.json();
      assert.equal(meta.schemaVersion, 3);
      name = meta.name;
      assert.match(name, /-manual-v4-.*\.sqlite$/);
    });
    await withStudio(file, checkWorkspace);
    const restore = () =>
      execFileSync(
        process.execPath,
        ["scripts/data-restore.mjs", name, recovered],
        { env: environment(file), stdio: "pipe" },
      );
    restore();
    assert.throws(restore, "Нельзя перезаписать уже восстановленный файл");
    await withStudio(recovered, checkWorkspace);
    // The second session ended on the sandbox. Recovery should not rewind it.
    const live = new DatabaseSync(file, { readOnly: true });
    try {
      const current = live
        .prepare("SELECT value FROM settings WHERE key='lastSession'")
        .get()?.value;
      assert.match(String(current), /sandbox/);
    } finally {
      live.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
