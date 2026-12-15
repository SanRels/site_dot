import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { compile, load, restore, serve, snapshot, summary } from "./main.mjs";

const expected = [
  { device: "north", count: 2, min: 80, max: 81, mean: 80.5, alerts: 1 },
  { device: "south", count: 2, min: 0, max: 100, mean: 50, alerts: 1 },
];
const fixture = join(import.meta.dirname, "readings.csv");
let engine;
before(() => {
  engine = compile();
});
after(() => engine?.clean());
function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(), "academy-capstone-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
async function session(dir, run) {
  const logs = [];
  const server = await serve(engine, dir, 0, (line) =>
    logs.push(JSON.parse(line)),
  );
  try {
    const { address, port } = server.address();
    assert.equal(address, "127.0.0.1");
    const get = (path = "/api/v1/summary") =>
      fetch("http://127.0.0.1:" + port + path, {
        signal: AbortSignal.timeout(5000),
      });
    await run(get, logs);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("C++ → SQLite → HTTP: граница 80, повторная загрузка и перезапуск", async (t) => {
  const dir = workspace(t);
  const first = load(engine, dir, fixture);
  assert.deepEqual(
    [first.accepted, first.duplicates, first.rejected, first.invalidLines],
    [4, 1, 1, [5]],
  );
  await session(dir, async (get, logs) => {
    const response = await get();
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), expected);
    assert.equal(logs[0].status, 200);
    assert.ok(logs[0].durationMs >= 0);
    assert.match(await (await get("/")).text(), /Влажность по узлам/);
    for (const file of ["/app.js", "/style.css"]) {
      const resource = await get(file);
      assert.equal(resource.status, 200);
      assert.ok((await resource.text()).length > 100);
    }
  });
  const again = load(engine, dir, fixture);
  assert.deepEqual(
    [again.accepted, again.duplicates, again.rejected],
    [0, 5, 1],
  );
  await session(dir, async (get) =>
    assert.deepEqual(await (await get()).json(), expected),
  );
});

test("HTTP: недоступная база даёт 503; пустая даёт 200 и []", async (t) => {
  const dir = workspace(t);
  await session(dir, async (get) => {
    const missing = await get();
    assert.equal(missing.status, 503);
    assert.deepEqual(await missing.json(), {
      error: "Сводка временно недоступна.",
    });
    const empty = join(dir, "empty.csv");
    writeFileSync(empty, "");
    load(engine, dir, empty);
    const response = await get();
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), []);
    assert.deepEqual(await (await get("/metrics")).json(), {
      requests: 2,
      errors: 1,
    });
  });
});

test("Снимок: новая копия возвращает прежнее состояние без замены живой базы", async (t) => {
  const dir = workspace(t);
  load(engine, dir, fixture);
  const name = await snapshot(dir);
  const file = join(dir, "next.csv");
  writeFileSync(file, "10,north,82\r\n11,west,60\r\n");
  load(engine, dir, file);
  const recovered = await restore(dir, name);
  assert.notEqual(recovered, dir);
  await session(recovered, async (get) =>
    assert.deepEqual(await (await get()).json(), expected),
  );
  const original = summary(engine, dir);
  assert.equal(original.length, 3);
  assert.equal(original[0].alerts, 2);
});

test("Ограничение проекта применяется ко всей базе; лишний пакет откатывается", (t) => {
  const dir = workspace(t);
  load(engine, dir, fixture);
  const file = join(dir, "batch.csv");
  writeFileSync(
    file,
    Array.from({ length: 9997 }, (_, i) => i + 10 + ",north,74").join("\n"),
  );
  assert.throws(() => load(engine, dir, file), /10 000/);
  assert.deepEqual(summary(engine, dir), expected);
});
