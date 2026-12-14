import { test } from "node:test";
import assert from "node:assert/strict";
import { tracks } from "../src/content/catalog";
import {
  exerciseIds,
  exercises,
  getExercise,
} from "../src/components/playground/exercises";
import {
  readLayout,
  type Box,
} from "../src/components/playground/layout-probe";
import {
  layoutIds,
  layouts,
} from "../src/components/playground/layout-practice";
import { formIds } from "../src/components/playground/forms";

test("Фронтенд: уникальные задания привязаны к опубликованным урокам", () => {
  const lessons = new Set(
    tracks.find((t) => t.id === "frontend")!.lessons.map((l) => l.id),
  );
  assert.equal(new Set(exerciseIds).size, exerciseIds.length);
  assert.equal(
    new Set(exerciseIds.map((id) => exercises[id].title)).size,
    exerciseIds.length,
  );
  for (const id of exerciseIds) {
    assert.equal(getExercise(id), id);
    const spec = exercises[id];
    assert.ok(lessons.has(spec.lesson), id + " / " + spec.lesson);
    assert.ok(spec.objectives.length >= 2);
    assert.ok(new Set(spec.hints).size >= 2);
    assert.ok(spec.files["index.html"].trim());
  }
  for (const id of [...layoutIds, ...formIds])
    assert.equal(exercises[id].files["script.js"], "");
  for (const id of layoutIds) assert.ok(new Set(layouts[id].widths).size >= 2);
  assert.equal(getExercise("unknown"), null);
});

test("Измерения: принимается только точный конверт текущей проверки", () => {
  const box: Box = {
    x: 16,
    y: 16,
    w: 328,
    h: 24,
    content: 328,
    inside: 328,
    weight: 400,
    font: 16,
    line: 24,
    pad: 0,
    border: 0,
    visible: true,
    color: "rgb(0, 0, 0)",
    display: "block",
    box: "content-box",
    wrap: "nowrap",
    overflow: "visible",
  };
  const metrics = { width: 360, viewport: 360, page: 360, boxes: [box, box] };
  const sample = { ...metrics, token: "run", channel: "academy-layout-v1" };
  const read = (value: unknown) => readLayout(value, "run", 360, 1);
  assert.deepEqual(read(sample), metrics);
  for (const value of [
    null,
    {},
    { ...sample, token: "previous" },
    { ...sample, channel: "other" },
    { ...sample, width: 768 },
    { ...sample, viewport: -1 },
    { ...sample, page: Infinity },
    { ...sample, extra: true },
    { ...sample, boxes: [box] },
    { ...sample, boxes: [box, { ...box, x: NaN }] },
    { ...sample, boxes: [box, { ...box, color: "x".repeat(97) }] },
  ])
    assert.equal(read(value), null);
});
