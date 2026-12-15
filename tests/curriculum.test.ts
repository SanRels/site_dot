import assert from "node:assert/strict";
import { test } from "node:test";
import { tracks } from "../src/content/catalog";

test("каталог содержит три направления, уникальные ID и упорядоченные зависимости", () => {
  assert.deepEqual(tracks.map((track) => track.id).sort(), [
    "cpp",
    "devops",
    "frontend",
  ]);
  const seen = new Set<string>();
  for (const track of tracks) {
    assert.ok(track.lessons.length > 0, track.id);
    for (const lesson of track.lessons) {
      assert.match(lesson.id, /^[a-z0-9][a-z0-9-]+$/);
      assert.ok(!seen.has(lesson.id), lesson.id);
      for (const prereq of lesson.prerequisites)
        assert.ok(seen.has(prereq), lesson.id + ": " + prereq);
      seen.add(lesson.id);
    }
  }
});

test("опубликованные уроки имеют понятные цели, объяснение и проверяемые задачи", () => {
  for (const { lessons } of tracks) {
    for (const lesson of lessons) {
      const exercise = lesson.exercise;
      assert.match(lesson.title, /[А-Яа-яЁё]/u);
      assert.ok(
        lesson.summary.trim().length &&
          lesson.objectives.every((goal) => goal.trim()) &&
          lesson.objectives.length,
      );
      assert.ok(lesson.body.trim().length >= 150, lesson.id);
      assert.ok(
        exercise.question.trim() &&
          exercise.prompt.trim() &&
          exercise.explanation.trim(),
        lesson.id,
      );
      assert.ok(
        exercise.hints.length && exercise.hints.every((hint) => hint.trim()),
        lesson.id,
      );
      const choices = exercise.choices.map((choice) => choice.trim());
      assert.ok(
        choices.length >= 2 &&
          choices.every(Boolean) &&
          new Set(choices).size === choices.length,
      );
      assert.ok(
        Number.isInteger(exercise.answer) &&
          exercise.answer >= 0 &&
          exercise.answer < choices.length,
      );
    }
  }
});
