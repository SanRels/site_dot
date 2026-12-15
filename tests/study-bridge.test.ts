import assert from "node:assert/strict";
import test from "node:test";
import { works } from "../src/content/manuals/cpp";
import {
  argumentExample,
  cleanupOrder,
  copyTrace,
  matrixExample,
  rowCountChoices,
  studyMode,
  volumeAfter,
} from "../src/components/manuals/study-model";

test("Модели привязаны к существующим работам 11–14, не меняют число работ и не подменяют другие дисциплины", () => {
  assert.equal(works.filter((w) => studyMode(w.id)).length, 8);
  assert.equal(studyMode("cpp-11"), "argument");
  assert.equal(studyMode("cpp-project-14"), "copy");
  assert.equal(studyMode("cpp-project-15"), null);
  for (const name of [
    "cpp-15",
    "frontend-11",
    "it-11",
    "devops-11",
    "constructor",
  ])
    assert.equal(studyMode(name), null);
});

test("Параметр-копия сохраняет исходное значение; ссылка и указатель допускают изменение", () => {
  assert.equal(argumentExample("value").after, 7);
  assert.equal(argumentExample("reference").after, 8);
  assert.equal(argumentExample("pointer").after, 8);
  assert.match(argumentExample("pointer").source, /if \(n\) \+\+\(\*n\);/);
  assert.match(argumentExample("reference").source, /add\(int& n\)/);
});

test("Частичная матрица: очистка не касается несозданных строк и заканчивается таблицей адресов", () => {
  assert.deepEqual(cleanupOrder(0), ["rows"]);
  assert.deepEqual(cleanupOrder(2), [1, 0, "rows"]);
  for (const n of rowCountChoices) {
    const order = cleanupOrder(n);
    assert.equal(order.length, n + 1);
    assert.equal(order.at(-1), "rows");
    assert.deepEqual(
      order.slice(0, n).reverse(),
      Array.from({ length: n }, (_, i) => i),
    );
    const source = matrixExample(n);
    assert.ok(source.includes("limit = " + n + ";"));
    assert.ok(
      source.indexOf("delete[] rows[made];") < source.indexOf("delete[] rows;"),
    );
  }
});

test("Невалидный запрос не сбрасывает последний принятый уровень", () => {
  for (const n of [0, 40, 100])
    assert.deepEqual(volumeAfter(5, n), { level: n, accepted: true });
  for (const n of [-1, 110, 101, NaN, 4.2])
    assert.deepEqual(volumeAfter(73, n), { level: 73, accepted: false });
});

test("Глубокая копия: все живые объекты независимы, буферы освобождаются по одному разу", () => {
  assert.deepEqual(
    copyTrace[5].slots.map((s) => s?.value),
    [4, 7, 2],
  );
  assert.deepEqual(copyTrace.at(-1)?.released, ["C", "D", "B", "A"]);
  for (const frame of copyTrace) {
    const live = frame.slots.flatMap((s) => (s ? [s.tag] : []));
    const all = [...live, ...frame.released];
    assert.equal(new Set(all).size, all.length, frame.line);
  }
  assert.ok(copyTrace.at(-1)?.slots.every((s) => s === null));
  const tag = works.find((w) => w.id === "cpp-project-14")!;
  assert.match(tag.example.code, /text\(other\.text\)/);
  assert.match(tag.example.code, /b\.rename\("B"\)/);
});
