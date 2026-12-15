import { test } from "node:test";
import assert from "node:assert/strict";
import { getExercise, exercises } from "../src/components/playground/exercises";
import { works } from "../src/content/manuals/frontend";

test("ИТ и веб-разработка: разные последовательности и первоисточники", () => {
  const sources = new Set<string>();
  const activities = new Set<string>();
  for (const discipline of ["it", "frontend"] as const) {
    const route = works.filter((work) => work.discipline === discipline);
    assert.ok(route.length, `Нет маршрута: ${discipline}`);
    const order = route.map((work) => work.order);
    assert.deepEqual(
      order,
      [...new Set(order)].sort((a, b) => a - b),
    );
    for (const work of route) {
      assert.equal(work.track, "frontend");
      assert.ok(work.id.startsWith(discipline + "-"), work.id);
      const citation = [work.source.label, work.source.locator].join(": ");
      assert.match(
        work.source.locator,
        /(?:[Сс]тр\.|[Сс]\.|[Рр]аздел|§|[Пп]ункт|[Гг]лава)/,
      );
      assert.ok(!sources.has(citation), citation);
      sources.add(citation);
      assert.ok(!activities.has(work.task), work.id);
      activities.add(work.task);
      assert.ok(work.theory.trim().length > 180, work.id);
      assert.ok(work.example.code.trim());
      assert.ok(new Set(work.hints).size >= 2);
      assert.ok(new Set(work.criteria).size >= 2);
      assert.ok(work.questions.some((q) => q.includes("?")));
    }
  }
  assert.equal(activities.size, works.length);
});

test("Тренировки открываются по действующим идентификаторам; внешние идеи отмечены отдельно", () => {
  const examples = works.filter((item) => item.extra);
  assert.ok(examples.length >= 2 && examples.length <= 4);
  for (const item of examples) {
    assert.equal(new URL(item.extra!.reference).protocol, "https:");
    assert.notEqual(item.extra!.prompt, item.task);
  }
  for (const discipline of ["it", "frontend"] as const) {
    const links = works.filter(
      (work) => work.discipline === discipline && work.exerciseId,
    );
    assert.ok(links.length);
    for (const work of links) {
      const exercise = getExercise(work.exerciseId!);
      assert.ok(exercise, work.id);
      assert.ok(exercises[exercise].files["index.html"].trim());
    }
  }
});

test("Веб: только подтверждённые работы с раздельной нумерацией", () => {
  const labs = works.filter((w) => /^it-\d{2}$/.test(w.id));
  assert.deepEqual(
    labs.map((w) => w.id),
    ["it-01", "it-02", "it-03", "it-04", "it-06", "it-07", "it-08", "it-13"],
  );
  for (const [id, pdf] of [
    ["it-07", "№5"],
    ["it-08", "№6"],
  ]) {
    const work = labs.find((w) => w.id === id)!;
    assert.ok(work.source.label.includes(pdf));
    assert.match(work.source.label, /общий материал/);
  }
  assert.deepEqual(
    works.filter((w) => w.discipline === "frontend").map((w) => w.id),
    Array.from({ length: 9 }, (_, i) => "frontend-0" + (i + 1)),
  );
  const first = works.find((w) => w.id === "frontend-01")!;
  for (const file of ["index", "about", "friends", "hobbies", "group", "sps"]) {
    assert.ok(first.task.includes(file + ".html"), file);
  }
});
