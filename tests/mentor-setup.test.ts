import assert from "node:assert/strict";
import test from "node:test";
import { qwenVersion, setupHandlers } from "../src/server/mentor-setup";

const origin = "http://127.0.0.1:3109";
const route = origin + "/api/mentor/setup";
const get = (check = false) =>
  new Request(route + (check ? "?check=1" : ""), {
    headers: { host: "127.0.0.1:3109" },
  });
const post = (body: object, from = origin, signal?: AbortSignal) =>
  new Request(route, {
    method: "POST",
    headers: {
      host: "127.0.0.1:3109",
      origin: from,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
    signal,
  });
const events = async (response: Response) =>
  (await response.text())
    .trim()
    .split("\n")
    .map((x) => JSON.parse(x));
const approved = { model: "qwen3.5:9b", confirm: true };

test("Мастер: чтение по явному запросу, жёсткий запрет и безопасный номер версии", async () => {
  let probes = 0;
  let pinned = false;
  const setup = setupHandlers({
    enabled: () => false,
    binary: () => true,
    pinned: () => pinned,
    transport: async (target) => {
      assert.equal(target, "/api/version");
      ++probes;
      return Response.json({ version: "0.40.22" });
    },
  });
  assert.deepEqual(await (await setup.GET(get())).json(), {
    enabled: false,
    pinnedOff: false,
    installed: true,
    reachable: null,
    version: null,
    compatible: null,
  });
  assert.equal(probes, 0);
  assert.equal((await (await setup.GET(get(true))).json()).version, "0.40.22");
  assert.equal(probes, 1);
  pinned = true;
  assert.equal((await (await setup.GET(get(true))).json()).reachable, null);
  assert.equal((await setup.POST(post(approved))).status, 503);
  assert.equal(probes, 1);
});

test("Мастер: загрузка требует локального источника и подтверждения заданной модели", async () => {
  let calls = 0;
  const setup = setupHandlers({
    enabled: () => true,
    pinned: () => false,
    transport: async (path, _, payload) => {
      if (path === "/api/version") return Response.json({ version: "0.40.22" });
      ++calls;
      assert.equal(path, "/api/pull");
      assert.deepEqual(payload, { model: "qwen3.5:9b", stream: true });
      return new Response(
        '{"status":"pulling layer","completed":30,"total":60}\n' +
          '{"status":"verifying sha256 digest"}\n{"status":"success"}\n',
      );
    },
  });
  assert.equal(
    (await setup.POST(post(approved, "http://example.test"))).status,
    403,
  );
  assert.equal(
    (await setup.POST(post({ ...approved, confirm: false }))).status,
    400,
  );
  assert.equal(
    (await setup.POST(post({ ...approved, model: "another:latest" }))).status,
    400,
  );
  assert.equal(calls, 0);
  const result = await setup.POST(post(approved));
  assert.equal(
    result.headers.get("content-type"),
    "application/x-ndjson; charset=utf-8",
  );
  assert.deepEqual(await events(result), [
    { status: "downloading", completed: 30, total: 60 },
    { status: "verifying" },
    { status: "success" },
  ]);
  assert.equal(calls, 1);
});

test("Мастер: один pull, отмена и повтор после ошибочного потока", async () => {
  let calls = 0;
  let stopped: AbortSignal | undefined;
  const setup = setupHandlers({
    enabled: () => true,
    pinned: () => false,
    transport: async (path, signal) => {
      if (path === "/api/version") return Response.json({ version: "0.40.22" });
      ++calls;
      if (calls === 1) {
        stopped = signal;
        return new Response(new ReadableStream());
      }
      if (calls === 2) return new Response("invalid JSON\n");
      return new Response(
        '{"error":"redirect target http://secret.test/token"}\n',
      );
    },
  });
  const control = new AbortController();
  const first = await setup.POST(post(approved, origin, control.signal));
  assert.equal(first.status, 200);
  assert.equal((await setup.POST(post(approved))).status, 409);
  control.abort();
  assert.equal(stopped?.aborted, true);
  assert.equal(
    (await events(await setup.POST(post(approved))))[0].status,
    "error",
  );
  const retry = await events(await setup.POST(post(approved)));
  assert.match(retry[0].error, /DNS/);
  assert.doesNotMatch(JSON.stringify(retry), /secret\.test/);
  assert.equal(calls, 3);
});

test("Мастер: версия до 0.17.5 не начинает сетевую загрузку", async () => {
  const setup = setupHandlers({
    enabled: () => true,
    pinned: () => false,
    transport: async (path) => {
      assert.equal(path, "/api/version");
      return Response.json({ version: "0.17.4" });
    },
  });
  assert.equal(qwenVersion("0.17.4"), false);
  assert.equal(qwenVersion("0.17.5"), true);
  assert.equal(qwenVersion("0.40.22"), true);
  assert.equal((await (await setup.GET(get())).json()).compatible, false);
  assert.equal((await setup.POST(post(approved))).status, 409);
});
