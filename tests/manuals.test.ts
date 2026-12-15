import { cppCheckpoints } from "../src/content/manuals/cpp-checkpoints";
import { itSelfCheckpoints } from "../src/content/manuals/it-self-checkpoints";
import { webCheckpoints } from "../src/content/manuals/web-checkpoints";
import { checkpoints } from "../src/content/manuals/checkpoints";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  findWork,
  manualWorks,
  publicReference,
  subjectHref,
  subjects,
  workHref,
  worksOf,
} from "../src/content/manuals";
import {
  practice,
  roadmapSource,
  works as operations,
} from "../src/content/manuals/devops";
import { getExercise } from "../src/components/playground/exercises";
import { cppIndex } from "../src/content/cpp-index";

test("Методички: три направления, отдельные дисциплины и однозначные маршруты", () => {
  assert.deepEqual(subjects.map(subjectHref).sort(), [
    "/manuals/cpp/algorithms",
    "/manuals/cpp/cpp-project",
    "/manuals/devops/devops",
    "/manuals/frontend/frontend",
    "/manuals/frontend/it",
  ]);
  assert.equal(new Set(manualWorks.map((w) => w.id)).size, manualWorks.length);
  assert.equal(subjects.flatMap(worksOf).length, manualWorks.length);
  for (const subject of subjects) {
    const rows = worksOf(subject);
    for (const [i, work] of rows.entries()) {
      assert.match(work.id, /^[a-z0-9][a-z0-9_-]{0,124}$/);
      assert.ok(Number.isSafeInteger(work.order), work.id);
      if (i > 0) assert.ok(rows[i - 1].order < work.order, work.id);
      assert.equal(workHref(work), subjectHref(subject) + "/" + work.id);
      assert.equal(findWork(workHref(work)), work);
      assert.equal(
        findWork("/manuals/other/" + subject.id + "/" + work.id),
        undefined,
      );
    }
  }
});

test("Методички: источник, теория, практика и постепенные подсказки для каждой работы", () => {
  for (const w of manualWorks) {
    for (const text of [
      w.title,
      w.source.label,
      w.source.locator,
      w.theory,
      w.example.language,
      w.example.code,
      w.task,
    ]) {
      assert.ok(text.trim(), w.id);
    }
    for (const description of [w.theory, w.task])
      assert.match(description, /[а-яё]/iu, w.id);
    for (const list of [w.criteria, w.questions, w.hints]) {
      assert.ok(list.length && list.every((x) => x.trim()), w.id);
      assert.equal(new Set(list.map((x) => x.trim())).size, list.length, w.id);
    }
    assert.ok(w.hints.length >= 2, w.id);
    assert.ok(
      w.prerequisites.every((x) => x.trim()),
      w.id,
    );
    assert.doesNotMatch(
      JSON.stringify(w),
      /(?:el\.ncfu\.ru|drive\.google\.com|\/workspace\/|\/tmp\/|[\w.+-]+@[\w.-]+\.[a-z]+)/i,
      w.id,
    );
    if (w.extra) {
      assert.ok(w.extra.prompt.trim(), w.id);
      assert.ok(publicReference(w.extra.reference), w.id);
    }
    if (w.exerciseId) {
      if (w.track === "cpp")
        assert.ok(
          cppIndex.some((x) => x.id === w.exerciseId),
          w.id,
        );
      else {
        assert.equal(w.track, "frontend");
        assert.equal(getExercise(w.exerciseId), w.exerciseId, w.id);
      }
    }
  }
  for (const unsafe of [
    "",
    "http://example.org",
    "javascript:void(0)",
    "//example.org",
    "https://user:pass@example.org",
  ]) {
    assert.equal(publicReference(unsafe), undefined);
  }
});

test("Алгоритмы: ЛР №11–14 не подменены этапами сквозного проекта", () => {
  const alg = manualWorks.filter((w) => w.discipline === "algorithms");
  const project = manualWorks.filter((w) => w.discipline === "cpp-project");
  for (let n = 11; n <= 19; n++) {
    assert.ok(
      project.some((w) => w.order === n),
      "Этап сквозного проекта №" + n,
    );
  }
  for (const w of project) assert.match(w.source.label, /сквозн/iu, w.id);
  for (const n of [11, 12, 13, 14]) {
    const source = alg.filter((w) =>
      new RegExp("(?:^|\\D)" + n + "(?:\\D|$)").test(w.source.label),
    );
    assert.ok(source.length > 0, "Нет самостоятельной ЛР №" + n);
    for (const w of source)
      assert.doesNotMatch(w.source.label, /сквозн/iu, w.id);
    const text = JSON.stringify(source);
    if (n === 11) assert.match(text, /указател/iu);
    if (n === 12) {
      assert.match(text, /new/);
      assert.match(text, /delete\s*\[\]/);
    }
  }
});

test("DevOps: самостоятельные занятия с открытыми источниками и отдельная практика", () => {
  assert.ok(publicReference(roadmapSource));
  assert.equal(new URL(roadmapSource).hostname, "kodekloud.com");
  assert.ok(operations.length >= 22);
  assert.ok(new Set(operations.map((w) => w.independent?.module)).size >= 11);
  assert.equal(
    manualWorks.filter((w) => w.track === "devops").length,
    operations.length,
  );
  assert.equal(
    manualWorks.some((w) => w.track !== "devops" && w.independent),
    false,
  );
  for (const w of operations) {
    assert.equal(w.track, "devops");
    assert.equal(w.discipline, "devops");
    assert.match(w.source.label, /KodeKloud/i);
    assert.ok(publicReference(w.source.locator), w.id);
    const step = w.independent;
    assert.ok(step, w.id);
    for (const text of [
      step.goal,
      step.workplace,
      step.tools,
      step.summary,
      step.module,
    ]) {
      assert.ok(text.trim(), w.id);
    }
    for (const list of [step.diagnostics, step.commands]) {
      assert.ok(list.length && list.every((x) => x.trim()), w.id);
    }
  }
  assert.ok(practice.length >= 2);
  assert.equal(new Set(practice.map((p) => p.title)).size, practice.length);
  for (const p of practice) {
    assert.ok(p.title.trim() && p.prompt.trim() && p.command.trim());
    assert.ok(publicReference(p.reference));
  }
});

test("Диагностика: ровно один вопрос на занятие, без пропущенных и посторонних работ", () => {
  const sources = [
    cppCheckpoints,
    itSelfCheckpoints,
    webCheckpoints,
    checkpoints,
  ];
  const ids = sources.flatMap((source) => Object.keys(source));
  assert.deepEqual(ids.sort(), manualWorks.map((w) => w.id).sort());
  const all = {
    ...cppCheckpoints,
    ...itSelfCheckpoints,
    ...webCheckpoints,
    ...checkpoints,
  };
  assert.equal(
    new Set(Object.values(all).map((q) => q.question.trim())).size,
    ids.length,
  );
  for (const w of manualWorks) {
    const quiz = all[w.id];
    assert.ok(quiz, w.id);
    assert.ok(quiz.question.trim() && quiz.feedback.trim(), w.id);
    const variants = quiz.options.map((s) => s.trim());
    assert.ok(variants.length >= 2 && variants.every(Boolean), w.id);
    assert.equal(new Set(variants).size, variants.length, w.id);
    assert.ok(
      Number.isInteger(quiz.answer) &&
        quiz.answer >= 0 &&
        quiz.answer < variants.length,
      w.id,
    );
  }
});

test("HTML и CSS: сайт из шести страниц не смешан с ЛР и самостоятельной работой по ИТ", () => {
  const front = manualWorks.filter((w) => w.discipline === "frontend");
  const it = manualWorks.filter((w) => w.discipline === "it");
  for (let n = 1; n <= 9; n++) {
    const row = front.find(
      (w) => w.id === "frontend-" + String(n).padStart(2, "0"),
    );
    assert.ok(row, "Фронтенд №" + n);
    assert.match(row.source.label, /фронтенд/iu, row.id);
    assert.match(row.source.label, new RegExp("№\\s*" + n + "(?!\\d)"), row.id);
  }
  const first = front.find((w) => w.id === "frontend-01")!;
  for (const file of ["index", "about", "friends", "hobbies", "group", "sps"]) {
    assert.ok(
      [first.task, ...first.criteria].join(" ").includes(file + ".html"),
      file,
    );
  }
  const itAssignments = ["it-04", "it-06", "it-self-06"];
  for (const n of [1, 2, 3, 4, 6, 7, 8, 13]) {
    assert.ok(
      it.some((w) => w.id === "it-" + String(n).padStart(2, "0")),
      "ЛР ИТ №" + n,
    );
  }
  for (const n of [1, 3, 4, 5, 6, 7, 8, 9]) {
    assert.ok(
      it.some((w) => w.id === "it-self-" + String(n).padStart(2, "0")),
      "СР ИТ №" + n,
    );
  }
  // Только материалы ИСПС. Одноимённые документы другого профиля
  // не заполняют пробелы в полученных файлах автоподстановкой.
  const excluded = new Set([
    "it-05",
    "it-09",
    "it-10",
    "it-11",
    "it-12",
    "it-self-02",
    "it-self-10",
    "it-self-11",
  ]);
  for (const w of it) {
    assert.ok(!excluded.has(w.id), "Нет источника ИСПС: " + w.id);
    assert.doesNotMatch(
      w.source.label + " " + w.source.locator,
      /РиСПО|Разработка и сопровождение программного обеспечения/iu,
      w.id,
    );
  }
  for (const [id, n] of [
    ["it-07", "5"],
    ["it-08", "6"],
  ]) {
    const row = it.find((w) => w.id === id)!;
    assert.ok(
      JSON.stringify(row.source).includes(n),
      id + " потеряна внутренняя нумерация PDF",
    );
  }
  for (const id of itAssignments) {
    const row = it.find((w) => w.id === id);
    assert.ok(row, id);
    assert.doesNotMatch(row.source.label, /фронтенд/iu, row.id);
    assert.match(
      JSON.stringify(row),
      id === "it-self-06" ? /JavaScript|\bJS\b/i : /CSS/i,
      row.id,
    );
  }
});
