import assert from "node:assert/strict";
import { test } from "node:test";
import { tracks } from "../src/content/catalog";
import { guidedChecks, withGuidance } from "../src/content/guidance";

test("у каждого опубликованного задания есть последовательные подсказки", () => {
  const lessons = tracks.flatMap((track) => track.lessons);
  const known = new Map(lessons.map((lesson) => [lesson.id, lesson]));
  for (const { id, exercise } of lessons) {
    const hints = exercise.hints.map((text) => text.trim());
    assert.ok(hints.length >= 2, id);
    assert.ok(hints.every(Boolean), id);
    assert.equal(new Set(hints).size, hints.length, id);
  }
  const checks = Object.entries(guidedChecks);
  assert.equal(new Set(Object.values(guidedChecks)).size, checks.length);
  for (const [id, hint] of checks) {
    const lesson = known.get(id);
    assert.ok(lesson, id);
    assert.equal(lesson.exercise.hints[1], hint, id);
  }
  assert.deepEqual(withGuidance(tracks), tracks);
});
