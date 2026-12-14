import { test } from "node:test";
import assert from "node:assert/strict";
import { tracks, validateCurriculum } from "../src/content/catalog";
import { checkpoints } from "../src/content/manuals/checkpoints";

test("Справочник: ни один прежний ID не перемещён в другой маршрут", () => {
  assert.deepEqual(validateCurriculum(), []);
  const copy = structuredClone(tracks);
  const first = copy[0].lessons[0];
  const last = copy.at(-1)!;
  // Unique valid content transplanted under the wrong track.
  last.lessons.push({ ...first, id: first.id + "-misfiled" });
  assert.deepEqual(validateCurriculum(copy), [
    `Чужое направление: ${first.id}-misfiled внутри ${last.id}`,
  ]);
});

test("Справочник: темы более раннего курса не засчитываются как изученные", () => {
  const copy = structuredClone(tracks);
  const web = copy.find((track) => track.id === "frontend")!;
  const ops = copy.find((track) => track.id === "devops")!;
  const foreign = web.lessons[0].id;
  const lesson = ops.lessons[0];
  lesson.prerequisites = [foreign];
  assert.deepEqual(validateCurriculum(copy), [
    `Некорректная предпосылка ${foreign} для ${lesson.id}`,
  ]);
});

test("Справочник: объяснение дано до проверки, смысл сохранённых ответов не менялся", () => {
  const build = tracks
    .find((t) => t.id === "cpp")!
    .lessons.find((l) => l.id === "cpp-build")!;
  assert.match(build.body, /\x60&&\x60/);
  assert.equal(build.exercise.answer, 1);
  assert.equal(build.exercise.choices[1], "g++ main.cpp -o hello && ./hello");
  const check = checkpoints["devops-19"];
  assert.equal(check.answer, 1);
  assert.equal(
    check.options[1],
    "Доступность образа внутри узлов kind, его тег и политику загрузки",
  );
  assert.doesNotMatch(check.options.join(" "), /Цвет страницы|HTML|CSS/i);
});
