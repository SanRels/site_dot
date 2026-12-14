import assert from "node:assert/strict";
import { test } from "node:test";
import { readLog } from "../src/components/playground/preview";

test("мост консоли пропускает только известные уровни и ограничивает сообщение", () => {
  const valid = { channel: "academy-preview", type: "info", message: "Готово" };
  assert.deepEqual(readLog(valid), { type: "info", message: "Готово" });
  for (const data of [
    null,
    42,
    {},
    { ...valid, channel: "unrelated" },
    { ...valid, type: "debug" },
    { ...valid, message: "x".repeat(513) },
  ]) {
    assert.equal(readLog(data), null);
  }
});
