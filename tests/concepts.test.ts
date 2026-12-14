import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  atomicStep,
  factorialTrace,
  transfer,
  growSize,
  boxSize,
  dnsQuery,
  pipeline,
  routeRequest,
} from "../src/components/visuals/conceptLogic";

test("Перемещение владельца сохраняет объект; reset запрещает доступ", () => {
  const initial = { owner: "a" as const, value: 41 };
  const b = transfer(initial, "move");
  assert.deepEqual(b, { owner: "b", value: 41 });
  assert.equal(transfer(b, "write").value, 42);
  const none = transfer(b, "reset");
  assert.equal(none.owner, null);
  assert.equal(transfer(none, "write"), none);
  assert.equal(transfer(none, "move"), none);
});

test("Факториал: база, возвраты и граница стека", () => {
  assert.equal(factorialTrace(0).at(-1)?.value, 1);
  const trace = factorialTrace(4);
  assert.deepEqual(trace[4].stack, [4, 3, 2, 1, 0]);
  assert.deepEqual(trace.at(-1)?.stack, []);
  assert.equal(trace.at(-1)?.value, 24);
  assert.throws(() => factorialTrace(-1), RangeError);
});

test("Раздельные load/store допускают потерю обновления, fetch_add — нет", () => {
  const bothRead = atomicStep(atomicStep(initial, "A", false), "B", false);
  assert.equal(
    atomicStep(atomicStep(bothRead, "A", false), "B", false).count,
    1,
  );
  const firstDone = atomicStep(atomicStep(initial, "A", false), "A", false);
  assert.equal(
    atomicStep(atomicStep(firstDone, "B", false), "B", false).count,
    2,
  );
  assert.equal(atomicStep(atomicStep(initial, "A", true), "B", true).count, 2);
});

test("Модель Flexbox и внешняя ширина блока", () => {
  assert.deepEqual(growSize(0), [60, 240]);
  assert.deepEqual(growSize(2), [180, 120]);
  assert.deepEqual(boxSize(16, true), { content: 140, outer: 180 });
  assert.deepEqual(boxSize(16, false), { content: 180, outer: 220 });
});

test("Балансировщик пропускает нездоровые узлы и распознаёт полный отказ", () => {
  assert.equal(routeRequest([true, false, true], 1), 2);
  assert.equal(routeRequest([true, false, false], 2), 0);
  assert.equal(routeRequest([false, false, false], 0), null);
});

test("DNS использует старый ответ до границы TTL", () => {
  const cached = dnsQuery(0, "A", null).cached;
  assert.equal(dnsQuery(59, "B", cached).cached.target, "A");
  assert.deepEqual(dnsQuery(60, "B", cached), {
    hit: false,
    cached: { target: "B", until: 120 },
  });
});

test("Публикация разрешена только после сборки и тестов", () => {
  assert.deepEqual(
    pipeline(-1, 3).map((x) => x.state),
    ["успех", "успех", "успех"],
  );
  assert.deepEqual(
    pipeline(1, 3).map((x) => x.state),
    ["успех", "ошибка", "пропуск"],
  );
  assert.equal(pipeline(1, 0)[0].state, "ожидание");
});
