import { test } from "node:test";
import assert from "node:assert/strict";
import { subjects, worksOf, manualWorks } from "../src/content/manuals";
import { webCheckpoints } from "../src/content/manuals/web-checkpoints";
import { itSelfCheckpoints } from "../src/content/manuals/it-self-checkpoints";
import { cppCheckpoints } from "../src/content/manuals/cpp-checkpoints";
import { checkpoints } from "../src/content/manuals/checkpoints";
import { coursePhases, workTag } from "../src/components/manuals/course-map";
import { syntaxParts } from "../src/components/manuals/syntax";

test("Карта: порядок модулей совпадает с навигацией, одинаковые номера ЛР и СР различимы", () => {
  for (const subject of subjects) {
    if (subject.id === "devops") continue;
    const works = worksOf(subject);
    const phases = coursePhases(subject.id, works);
    assert.ok(phases.length >= 2);
    assert.deepEqual(
      phases.flatMap((p) => p.works),
      works,
    );
    const labels = works.map(workTag);
    assert.equal(new Set(labels).size, works.length);
    if (subject.id === "it")
      assert.ok(labels.includes("СР №1") && labels.includes("ЛР №1"));
    if (subject.id === "cpp-project") assert.equal(labels[0], "Этап №11");
  }
});
test("Разметка кода сохраняет все пробелы, символы, текст упражнений и ответов", () => {
  function verify(s: string) {
    assert.equal(
      syntaxParts(s)
        .map((x) => x.value)
        .join(""),
      s,
    );
  }
  for (const w of manualWorks) {
    [w.theory, w.task, ...w.hints, ...w.questions, ...w.criteria].forEach(
      verify,
    );
  }
  for (const q of Object.values({
    ...webCheckpoints,
    ...cppCheckpoints,
    ...itSelfCheckpoints,
    ...checkpoints,
  })) {
    [q.question, ...q.options, q.feedback].forEach(verify);
  }
  const literals = [
    "int**",
    "*p",
    "<memory>",
    "<script>",
    "=>",
    "display: grid;",
    'href="example.html"',
  ];
  assert.deepEqual(
    syntaxParts(literals.join(" и "))
      .filter((x) => x.kind === "code")
      .map((x) => x.value),
    literals,
  );
  assert.deepEqual(syntaxParts("Вариант 12: примерint и 5 слов."), [
    { kind: "text", value: "Вариант 12: примерint и 5 слов." },
  ]);
  const block = "```cpp\nint** p;\n*p = nullptr;\n```";
  assert.deepEqual(syntaxParts(block), [
    { kind: "block", language: "cpp", value: block },
  ]);
});
