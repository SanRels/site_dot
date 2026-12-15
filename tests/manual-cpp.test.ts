import assert from "node:assert/strict";
import test from "node:test";
import { works } from "../src/content/manuals/cpp";
import { cppIndex } from "../src/content/cpp-index";

const labs = works.filter((w) => w.discipline === "algorithms");
const stages = works.filter((w) => w.discipline === "cpp-project");

test("C++: номера лабораторных и этапов проекта не смешиваются", () => {
  assert.deepEqual(
    labs.map((w) => w.order),
    [11, 12, 13, 14],
  );
  assert.deepEqual(
    stages.map((w) => w.order),
    [11, 12, 13, 14, 15, 16, 17, 18, 19],
  );
  assert.equal(new Set(works.map((w) => w.id)).size, works.length);
  for (const w of works) {
    assert.equal(w.track, "cpp");
    assert.equal(
      w.id,
      (w.discipline === "algorithms" ? "cpp-" : "cpp-project-") + w.order,
    );
    assert.match(w.source.locator, /с\.\s*\d+/u);
    assert.ok(
      w.prerequisites.length && w.questions.length >= 2 && w.hints.length >= 2,
    );
    assert.doesNotMatch(
      JSON.stringify(w),
      /el\.ncfu\.ru|variant=|study-handoff|\/workspace\/|[А-Яа-я]+@[\w.-]+/iu,
    );
  }
  assert.match(stages[0].prerequisites.join(" "), /журнал/iu);
  assert.ok(stages.every((w) => w.criteria.some((c) => c.includes("коммит"))));
});

test("C++: три уровня, материалы защиты и критерии вне индивидуального варианта", () => {
  for (const w of labs) {
    const rubric = w.criteria.join(" ");
    for (const grade of [3, 4, 5])
      assert.ok(rubric.includes("На " + grade + ":"));
    assert.match(rubric, /DOCX.+PDF/u);
    assert.match(rubric, /блок-схем/u);
    assert.match(rubric, /§5/u);
  }
  const expected = [
    ["int**", "nullptr", "const", "end - begin"],
    [
      "new[]",
      "delete[]",
      "nullptr",
      "сортиров",
      "матриц",
      "resize",
      "push_back",
      "pop_back",
      "std::vector",
    ],
    ["private", "public", "this", "UML"],
    ["правило трёх", "копирован", "delete[]", "UML", "присваиван"],
  ];
  labs.forEach((w, i) =>
    expected[i].forEach((part) =>
      assert.ok(w.criteria.join(" ").includes(part), w.id + ": " + part),
    ),
  );
});

test("C++: код доступен как отдельная программа, ссылки ведут только на существующие тренировки", () => {
  assert.equal(new Set(works.map((w) => w.example.code)).size, works.length);
  for (const w of works) {
    assert.equal(w.example.language, "cpp");
    assert.match(w.example.code, /int main\(\)/);
    assert.ok(
      !w.example.code.includes("'\n'"),
      "В код попал перенос вместо C++ escape: " + w.id,
    );
    if (w.exerciseId) assert.ok(cppIndex.some((x) => x.id === w.exerciseId));
    if (w.extra) assert.equal(new URL(w.extra.reference).protocol, "https:");
  }
  assert.equal(works.filter((w) => w.extra).length, 2);
});

test("C++: каждой работе соответствует самостоятельная проверка с разбором", async () => {
  const { cppCheckpoints } =
    await import("../src/content/manuals/cpp-checkpoints");
  assert.deepEqual(
    Object.keys(cppCheckpoints).sort(),
    works.map((w) => w.id).sort(),
  );
  for (const w of works) {
    const c = cppCheckpoints[w.id];
    assert.equal(new Set(c.options).size, 3);
    assert.ok(c.options[c.answer].trim());
    assert.ok(c.feedback.trim().length > 40);
  }
});
