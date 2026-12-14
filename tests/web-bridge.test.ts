import { test } from "node:test";
import assert from "node:assert/strict";
import {
  flexGeometry,
  markerRule,
  fileCases,
} from "../src/components/manuals/web-model";
test("Оси Flexbox: перенос зависит от доступной длины и двух промежутков", () => {
  for (const axis of ["row", "column"] as const) {
    for (const compact of [false, true]) {
      const b = flexGeometry(axis, compact);
      assert.equal(axis === "row" ? b.width : b.height, b.length);
      assert.equal(b.tile * 3 + b.gap * 2, 118);
      assert.equal(b.fit, compact ? 2 : 3);
      assert.equal(b.lines, compact ? 2 : 1);
    }
  }
});
test("Вложенный селектор отличается от потомка. Для переключения подходят только две страницы из шести.", () => {
  assert.equal(markerRule(true), ".ticket--closed");
  assert.equal(markerRule(false), ".ticket --closed");
  assert.equal(new Set(fileCases.map((e) => e.file)).size, 6);
  assert.deepEqual(
    fileCases.filter((e) => e.target).map((e) => e.file),
    ["about.html", "group.html"],
  );
});
