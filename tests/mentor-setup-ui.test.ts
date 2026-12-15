import test from "node:test";
import assert from "node:assert/strict";
import {
  layerFraction,
  oldOllama,
  readLayers,
  type Layer,
} from "../src/components/mentor/setup-protocol";

function stream(data: string) {
  const buf = new TextEncoder().encode(data);
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (let i = 0; i < buf.length; i += 7)
        controller.enqueue(buf.slice(i, i + 7));
      controller.close();
    },
  });
}
test("Мастер наставника: порог версии и корректный процент только для отдельного слоя", () => {
  assert.equal(oldOllama("0.17.4"), true);
  assert.equal(oldOllama("0.17.5"), false);
  assert.equal(oldOllama("v0.18.1"), false);
  assert.equal(oldOllama(null), false);
  assert.equal(
    layerFraction({ status: "downloading", completed: 3, total: 7 }),
    42,
  );
  for (const values of [
    [-1, 2],
    [5, 4],
    [0, 0],
  ])
    assert.equal(
      layerFraction({
        status: "downloading",
        completed: values[0],
        total: values[1],
      }),
      undefined,
    );
  assert.equal(
    layerFraction({ status: "verifying", completed: 20, total: 20 }),
    undefined,
  );
});
test("Мастер наставника: части UTF-8/NDJSON, несколько слоёв и успех только по явной записи", async () => {
  const events: Layer[] = [];
  const data = [
    { status: "downloading", completed: 42, total: 42 },
    { status: "downloading", completed: 0, total: 10 },
    { status: "verifying" },
    { status: "success" },
  ];
  await readLayers(
    stream(data.map((e) => JSON.stringify(e)).join("\r\n")),
    (e) => events.push(e),
  );
  assert.deepEqual(events, data);
  await assert.rejects(
    readLayers(stream('{"status":"error","error":"Нет места"}'), () => {}),
    /Нет места/,
  );
  await assert.rejects(
    readLayers(
      stream('{"status":"downloading","completed":8,"total":8}'),
      () => {},
    ),
    /без подтверждения/,
  );
  await assert.rejects(
    readLayers(stream('{"status":"unknown"}'), () => {}),
    /без подтверждения/,
  );
});
