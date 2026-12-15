import assert from "node:assert/strict";
import { test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { GET, POST, DELETE } from "../src/app/api/mentor/sessions/route";
import { POST as ask } from "../src/app/api/mentor/route";
import {
  GET as archive,
  DELETE as purge,
} from "../src/app/api/mentor-history/route";
import { beginTurn } from "../src/app/api/mentor/journal";
import { boundedHistory } from "../src/server/mentor-session";
import { database } from "../src/server/db";
import {
  createSnapshot,
  restoreSnapshot,
  snapshotDir,
} from "../src/server/durability/snapshots";
import { setupHandlers } from "../src/server/mentor-setup";
import { courseBlocks } from "../src/content/course";

const origin = "http://127.0.0.1:3109";
const headers = {
  host: "127.0.0.1:3109",
  origin,
  "content-type": "application/json",
};
const req = (
  data?: unknown,
  method = data === undefined ? "GET" : "POST",
  query = "",
) =>
  new Request(origin + "/api/mentor/sessions?" + query, {
    headers,
    method,
    body: JSON.stringify(data),
  });
const get = async (query = "") =>
  (await GET(req(undefined, "GET", query))).json();
const model = "qwen3.5:9b";

test("Наставник: v3→v4, локальная память по темам, контекст, поиск, восстановление и удаление", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "academy-k9-mentor-"));
  const file = join(dir, "test.sqlite");
  process.env.ACADEMY_DB_PATH = file;
  process.env.ACADEMY_OLLAMA = "1";
  t.after(() => {
    database().close();
    rmSync(dir, { recursive: true, force: true });
  });
  // Prepare a full K8 fixture in a different process, leaving the test
  // process to exercise the real startup path for an existing v3 file.
  function fresh(script: string) {
    return execFileSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "-e",
        'const db=require("./src/server/db.ts").database();' +
          script +
          ";db.close()",
      ],
      { encoding: "utf8", env: { ...process.env, ACADEMY_DB_PATH: file } },
    );
  }
  fresh(
    'db.exec("DROP TABLE mentor_membership; DROP TABLE mentor_sessions; DROP TABLE card_tracks; DROP TABLE course_progress; PRAGMA user_version=3;");db.prepare("INSERT INTO mentor_messages(role,content,model,status,createdAt) VALUES (?,?,?,?,?)").run("user","Старый вопрос", "v3","complete",new Date().toISOString())',
  );
  const db = database();
  assert.equal(db.prepare("PRAGMA user_version").get()?.user_version, 4);
  assert.equal(
    (await (await archive(req())).json()).messages[0].content,
    "Старый вопрос",
  );
  assert.deepEqual((await get()).sessions, []);
  const calls: {
    messages: { role: string; content: string }[];
    think?: boolean;
    options: { num_ctx: number };
  }[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (path: string, opts: RequestInit) => {
      assert.equal(opts.redirect, "error");
      if (path === "http://127.0.0.1:11434/api/tags")
        return Response.json({
          models: [{ name: model }, { name: "gemma3:4b" }],
        });
      assert.equal(path, "http://127.0.0.1:11434/api/chat");
      calls.push(JSON.parse(String(opts.body)));
      return new Response(
        JSON.stringify({
          message: {
            content: calls.at(-1)?.messages[0].content.includes("DevOps")
              ? "Посмотри на путь."
              : "Начни с адреса.",
          },
          done: true,
        }),
      );
    },
  );
  const topic = { trackId: "cpp" as const, lessonId: "cpp-11" };
  const question = { ...topic, model, message: "Что такое указатель?" };
  const reply = await ask(req(question));
  assert.equal(reply.status, 200);
  const id = reply.headers.get("x-mentor-session");
  assert.ok(id);
  assert.equal(await reply.text(), "Начни с адреса.");
  const first = await get("id=" + id);
  assert.equal(first.session.model, model);
  assert.equal(first.session.title, question.message);
  assert.deepEqual(
    first.messages.map((m: { role: string }) => m.role),
    ["user", "assistant"],
  );
  assert.equal(calls[0].think, false);
  assert.match(calls[0].messages[0].content, /Не здоровайся/);
  assert.equal(calls[0].messages.length, 2);
  const second = await ask(
    req({
      ...question,
      message: "А ссылка?",
      window: 4096,
      sessionId: id,
      context: "Фрагмент",
      mode: "deep",
    }),
  );
  await second.text();
  assert.equal(calls[1].think, true);
  assert.equal(calls[1].options.num_ctx, 4096);
  assert.deepEqual(
    calls[1].messages.map((m) => m.role),
    ["system", "user", "assistant", "user"],
  );
  assert.equal(calls[1].messages[1].content, question.message);
  assert.equal(calls[1].messages[2].content, "Начни с адреса.");
  assert.match(calls[1].messages[3].content, /Фрагмент/);
  assert.doesNotMatch(JSON.stringify(calls[1]), /Старый вопрос/);
  assert.equal(
    (await ask(req({ ...question, sessionId: id, lessonId: "cpp-12" }))).status,
    404,
  );
  assert.equal(
    (await ask(req({ ...question, sessionId: id, trackId: "frontend" })))
      .status,
    400,
  );
  assert.equal((await ask(req({ ...question, window: 120000 }))).status, 400);
  assert.equal(
    (
      await GET(
        req(undefined, "GET", "trackId=devops&lessonId=devops-01&id=" + id),
      )
    ).status,
    404,
  );
  assert.equal(calls.length, 2);
  const create = await POST(
    req({
      action: "create",
      title: "Второй чат",
      trackId: "devops",
      lessonId: courseBlocks("devops")[0].block.id,
      model: "gemma3:4b",
    }),
  );
  const other = (await create.json()).session;
  assert.notEqual(other.id, id);
  assert.equal(other.topic.track, "devops");
  assert.equal(other.topic.lessonId, other.lessonId);
  assert.ok(Array.isArray(other.topic.theory));
  assert.equal(other.topic.solution, undefined);
  assert.equal(
    (await POST(req({ action: "model", ...topic, id, model: "qwen3.5:4b" })))
      .status,
    200,
  );
  assert.equal((await get("id=" + id)).session.model, "qwen3.5:4b");
  assert.equal(
    (
      await POST(
        req({
          action: "model",
          trackId: "devops",
          lessonId: other.lessonId,
          id,
          model,
        }),
      )
    ).status,
    404,
  );

  const dev = await ask(
    req({
      trackId: other.trackId,
      lessonId: other.lessonId,
      sessionId: other.id,
      model: other.model,
      message: "Чем отличается каталог?",
    }),
  );
  assert.equal(dev.status, 200);
  await dev.text();
  assert.equal(calls[2].messages.length, 2);
  assert.match(calls[2].messages[0].content, /DevOps/);
  assert.doesNotMatch(JSON.stringify(calls[2]), /указатель|Фрагмент/);
  assert.equal(calls[2].think, undefined);
  assert.equal((await get()).sessions[0].id, other.id);
  assert.deepEqual(
    (await get("trackId=cpp&lessonId=cpp-11")).sessions.map(
      (s: { id: string }) => s.id,
    ),
    [id],
  );
  assert.equal(
    (await POST(req({ action: "rename", title: "Тема памяти", id }))).status,
    200,
  );
  for (const phrase of ["ТЕМА", "АДРЕСА", "указатель"]) {
    const found = await get("q=" + encodeURIComponent(phrase));
    assert.deepEqual(
      found.sessions.map((s: { id: string }) => s.id),
      [id],
    );
  }
  assert.equal((await POST(req({ action: "open", id }))).status, 200);
  assert.equal(
    fresh(
      'console.log(db.prepare("SELECT id FROM mentor_sessions ORDER BY openedAt DESC LIMIT 1").get().id)',
    ).trim(),
    id,
  );
  const bad = {
    ...question,
    remember: false,
    transient: [
      { role: "system", content: "!" },
      { role: "assistant", content: "?" },
    ],
  };
  assert.equal((await ask(req(bad))).status, 400);
  assert.equal(
    (await ask(req({ ...bad, transient: [{ role: "user", content: "?" }] })))
      .status,
    400,
  );
  const one = await ask(
    req({
      ...bad,
      transient: [
        { role: "user", content: "Мой первый вопрос" },
        { role: "assistant", content: "Ответ" },
      ],
    }),
  );
  assert.equal(one.status, 200);
  await one.text();
  assert.equal(one.headers.get("x-mentor-session"), null);
  assert.equal(calls.at(-1)?.messages[1].content, "Мой первый вопрос");
  assert.equal((await get()).sessions.length, 2);
  beginTurn(model, "Контрольная точка", topic, id)?.write(
    "Обрыв",
    "interrupted",
  );
  assert.doesNotMatch(
    JSON.stringify(boundedHistory(id, 4096)),
    /Обрыв|Контрольная точка/,
  );
  for (let i = 0; i < 20; i++)
    beginTurn(model, "Вопрос " + i, topic, id)?.write("Ответ " + i, "complete");
  assert.equal(boundedHistory(id, 10000).length, 18);
  assert.equal(boundedHistory(id, 10000, true).at(-1)?.content, "Ответ 18");
  assert.ok(
    boundedHistory(id, 150).reduce((n, m) => n + m.content.length, 0) <= 150,
  );
  const latest = await get("id=" + id);
  assert.equal(latest.messages.length, 24);
  assert.equal(latest.more, true);
  assert.equal(
    (await get("id=" + id + "&before=" + latest.messages[0].id)).messages
      .length,
    22,
  );
  assert.equal((await purge(req({ confirm: true }, "DELETE"))).status, 200);
  assert.equal((await get("id=" + id)).messages.length, 24);
  db.prepare(
    "INSERT INTO cards(id,front,back,dueAt) VALUES('sample','A','B','2026')",
  ).run();
  db.exec(
    "INSERT INTO card_tracks VALUES('sample','cpp'); INSERT INTO course_progress VALUES('block','cpp',1,1,'2026')",
  );
  const snapshot = await createSnapshot(file);
  const restored = join(dir, "restored.sqlite");
  await restoreSnapshot(join(snapshotDir(file), snapshot.name), file, restored);
  const copy = new DatabaseSync(restored, { readOnly: true });
  try {
    for (const name of [
      "mentor_sessions",
      "mentor_messages",
      "mentor_membership",
      "card_tracks",
      "course_progress",
    ])
      assert.deepEqual(
        copy.prepare("SELECT * FROM " + name).all(),
        db.prepare("SELECT * FROM " + name).all(),
      );
    assert.deepEqual(copy.prepare("PRAGMA foreign_key_check").all(), []);
  } finally {
    copy.close();
  }
  assert.equal(
    (await DELETE(req({ id, confirm: false }, "DELETE"))).status,
    400,
  );
  assert.equal(
    (await DELETE(req({ id, confirm: true }, "DELETE"))).status,
    200,
  );
  assert.equal((await GET(req(undefined, "GET", "id=" + id))).status, 404);
  assert.equal((await get("id=" + other.id)).messages.length, 2);
  assert.equal((await (await archive(req())).json()).messages.length, 0);
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
});

test("Gemma: мастер запрашивает конкретный тег только при явном согласии", async () => {
  const calls: unknown[] = [];
  const { POST } = setupHandlers({
    pinned: () => false,
    enabled: () => true,
    transport: async (path, _, body) => {
      if (path === "/api/version") return Response.json({ version: "0.18.1" });
      calls.push(body);
      return new Response('{"status":"success"}\n');
    },
  });
  const model = "gemma3:4b";
  assert.equal((await POST(req({ model }))).status, 400);
  assert.equal(calls.length, 0);
  const accepted = await POST(req({ model, confirm: true }));
  await accepted.text();
  assert.deepEqual(calls, [{ model, stream: true }]);
});
