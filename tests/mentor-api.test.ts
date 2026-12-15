import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { GET as getModels, POST as ask } from "../src/app/api/mentor/route";
import {
  GET as getHistory,
  DELETE as clear,
} from "../src/app/api/mentor-history/route";
import { POST as prefs } from "../src/app/api/state/route";
import { database } from "../src/server/db";

const base = "http://127.0.0.1:3109";
const headers = {
  host: "127.0.0.1:3109",
  origin: base,
  "content-type": "application/json",
};
const req = (
  data?: unknown,
  method = data === undefined ? "GET" : "POST",
  signal?: AbortSignal,
) =>
  new Request(base + "/api/mentor", {
    headers,
    method,
    body: JSON.stringify(data),
    signal,
  });
const input = {
  model: "local:7b",
  message: "Что такое стек?",
  context: "Пример из урока",
};
const history = async () => (await getHistory(req())).json();
const token = (content: string) =>
  JSON.stringify({ message: { content }, done: false }) + "\n";
const encode = (value: string) => new TextEncoder().encode(value);

test("Наставник: локальные модели, журнал SQLite, отмена, лимиты и очистка", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "academy-mentor-"));
  const file = join(dir, "test.sqlite");
  process.env.ACADEMY_DB_PATH = file;
  t.after(() => {
    database().close();
    rmSync(dir, { recursive: true, force: true });
  });
  let calls = 0;
  let offline = false;
  let malformedTags = false;
  let qwenMode: "quick" | "deep" | undefined;
  let reply = () =>
    new Response(token("Стек ") + token("растёт.") + '{"done":true}');
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string, options: RequestInit) => {
      calls++;
      if (offline) throw Error("Нет локальной службы в тесте");
      assert.equal(options.redirect, "error");
      if (url === "http://127.0.0.1:11434/api/tags")
        return Response.json(
          malformedTags
            ? { models: 42 }
            : {
                models: [
                  null,
                  [],
                  "not a record",
                  { name: "local:7b" },
                  { name: "local:7b" },
                  ...(qwenMode ? [{ name: "qwen3.5:9b" }] : []),
                  { name: "bad name with spaces" },
                  { name: "alias", remote_host: "remote" },
                  { name: "alias2", remote_model: "remote" },
                  { name: "other:cloud" },
                  { name: "other:70b-cloud" },
                ],
              },
        );
      assert.equal(url, "http://127.0.0.1:11434/api/chat");
      const payload = JSON.parse(String(options.body));
      assert.equal(payload.model, qwenMode ? "qwen3.5:9b" : input.model);
      assert.deepEqual(
        payload.options,
        qwenMode
          ? {
              num_ctx: qwenMode === "deep" ? 4096 : 3072,
              num_predict: qwenMode === "deep" ? 768 : 384,
            }
          : { num_ctx: 4096, num_predict: 480 },
      );
      if (qwenMode) {
        assert.equal(payload.think, qwenMode === "deep");
        assert.equal(payload.keep_alive, "1m");
      } else {
        assert.equal(payload.think, undefined);
      }
      assert.equal(payload.messages.length, 2);
      return reply();
    },
  );
  process.env.ACADEMY_OLLAMA = "0";
  assert.equal((await ask(req(input))).status, 503);
  assert.equal((await (await getModels(req())).json()).reason, "disabled");
  assert.equal(calls, 0);
  process.env.ACADEMY_OLLAMA = "1";
  offline = true;
  assert.equal((await (await getModels(req())).json()).reason, "offline");
  offline = false;
  malformedTags = true;
  assert.equal((await (await getModels(req())).json()).reason, "offline");
  malformedTags = false;
  assert.deepEqual(await (await getModels(req())).json(), {
    available: true,
    models: ["local:7b"],
  });
  assert.equal((await ask(req({ ...input, model: "alias" }))).status, 400);
  assert.equal(
    (await ask(req({ ...input, message: "x".repeat(3001) }))).status,
    400,
  );
  assert.equal((await history()).messages.length, 0);

  const actual = await ask(req(input));
  assert.equal(await actual.text(), "Стек растёт.");
  const first = (await history()).messages;
  assert.equal(first.length, 2);
  assert.equal(first[0].content, input.message);
  assert.equal(first[1].content, "Стек растёт.");
  assert.equal(first[1].status, "complete");
  assert.doesNotMatch(JSON.stringify(first), /Пример из урока/);
  const reopened = execFileSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "-e",
      `
    const {GET}=require("./src/app/api/mentor-history/route.ts");
    GET(new Request("${base}/api/mentor-history",{headers:{host:"127.0.0.1:3109"}})).then(res=>res.json()).then(data=>process.stdout.write(JSON.stringify(data.messages)));
  `,
    ],
    { env: { ...process.env, ACADEMY_OLLAMA: "0" }, encoding: "utf8" },
  );
  assert.deepEqual(JSON.parse(reopened), first);

  await (await ask(req({ ...input, remember: false }))).text();
  await prefs(req({ settings: { mentorHistory: false } }));
  await (await ask(req({ ...input, remember: true }))).text();
  assert.deepEqual((await history()).messages, first);
  await prefs(req({ settings: { mentorHistory: true } }));

  let cancelled = 0;
  reply = () =>
    new Response(
      new ReadableStream({
        start(c) {
          c.enqueue(encode(token("Часть")));
        },
        cancel() {
          cancelled++;
        },
      }),
    );
  const partial = await ask(req(input));
  const reader = partial.body!.getReader();
  await reader.read();
  assert.equal((await ask(req(input))).status, 429);
  await reader.cancel();
  assert.equal(cancelled, 1);
  const tail = async () => (await history()).messages.at(-1);
  assert.equal((await tail()).status, "interrupted");
  assert.equal((await tail()).content, "Часть");
  const ctrl = new AbortController();
  const aborted = await ask(req(input, "POST", ctrl.signal));
  const inFlight = aborted.text();
  ctrl.abort();
  await assert.rejects(inFlight);
  assert.equal((await tail()).status, "interrupted");
  assert.equal(cancelled, 2);
  reply = () => new Response(token("Оборвано"));
  await assert.rejects((await ask(req(input))).text());
  assert.equal((await tail()).status, "error");
  assert.equal((await tail()).content, "Оборвано");
  reply = () =>
    new Response(token("Длинный") + '{"done":true,"done_reason":"length"}\n');
  await assert.rejects((await ask(req(input))).text());
  assert.equal((await tail()).status, "interrupted");
  reply = () => new Response(token("x".repeat(16001)));
  await assert.rejects((await ask(req(input))).text());
  assert.equal((await tail()).status, "error");
  assert.equal((await tail()).content, "");
  reply = () => new Response("unavailable", { status: 503 });
  assert.equal((await ask(req(input))).status, 503);
  assert.equal((await tail()).status, "error");

  reply = () => new Response(token("Тест") + '{"done":true}\n');
  for (let i = 0; i < 5; i++) await (await ask(req(input))).text();
  const page = await history();
  assert.equal(page.messages.length, 20);
  assert.equal(page.more, true);
  const older = await (
    await getHistory(
      new Request(base + "/api/mentor-history?before=" + page.messages[0].id, {
        headers,
      }),
    )
  ).json();
  assert.equal(older.more, false);
  assert.deepEqual(older.messages.slice(0, 2), first);
  assert.equal((await clear(req({ confirm: false }, "DELETE"))).status, 400);
  assert.equal(
    (
      await clear(
        new Request(base + "/api/mentor-history", {
          method: "DELETE",
          headers: { ...headers, origin: "https://other.invalid" },
          body: '{"confirm":true}',
        }),
      )
    ).status,
    403,
  );
  assert.equal((await clear(req({ confirm: true }, "DELETE"))).status, 200);
  assert.equal((await history()).messages.length, 0);

  // The writer exits without closing the stream. A subsequent process reads
  // the last committed output; it must not be marked as a completed answer.
  execFileSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "-e",
      `
    const {POST}=require("./src/app/api/mentor/route.ts");
    globalThis.fetch=async url => url.endsWith("/api/tags")
      ? Response.json({models:[{name:"local:7b"}]})
      : new Response(new ReadableStream({
          start(c){c.enqueue(new TextEncoder().encode(${JSON.stringify(token("Контрольная точка"))}));}
        }));
    POST(new Request("${base}/api/mentor",{
      method:"POST",headers:${JSON.stringify(headers)},body:JSON.stringify(${JSON.stringify(input)})
    })).then(async res=>{await res.body.getReader().read();process.exit(0);});
  `,
    ],
    {
      env: { ...process.env, ACADEMY_DB_PATH: file, ACADEMY_OLLAMA: "1" },
      timeout: 10000,
    },
  );
  assert.equal((await tail()).status, "interrupted");
  assert.equal((await tail()).content, "Контрольная точка");

  await prefs(req({ settings: { localMentorEnabled: false } }));
  assert.equal((await (await getModels(req())).json()).reason, "disabled");
  await prefs(req({ settings: { localMentorEnabled: true } }));
  delete process.env.ACADEMY_OLLAMA;
  reply = () => new Response(token("Проверка") + '{"done":true}\n');
  for (const mode of ["quick", "deep"] as const) {
    qwenMode = mode;
    const guide = await ask(
      req({
        ...input,
        model: "qwen3.5:9b",
        mode,
        level: "beginner",
        remember: false,
      }),
    );
    assert.equal(await guide.text(), "Проверка");
  }
  process.env.ACADEMY_OLLAMA = "0";
  assert.equal((await (await getModels(req())).json()).reason, "disabled");
});
