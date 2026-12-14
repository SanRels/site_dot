import assert from "node:assert/strict";
import test from "node:test";
import { sceneDpr } from "../src/components/home/scene-quality";

test("Экономный и детальный режимы учитывают пределы плотности", () => {
  assert.equal(sceneDpr("low", 1_200, 720, 3), 1);
  assert.equal(sceneDpr("high", 1_200, 720, 3), 2);
  assert.equal(sceneDpr("high", 400, 600, 1.25), 1.25);
});

test("Автоматический режим ограничивает пиксели на широком экране", () => {
  assert.equal(sceneDpr("auto", 800, 500, 2), 1.5);
  assert.equal(sceneDpr("auto", 800, 500, 1), 1);
  const dpr = sceneDpr("auto", 1_600, 800, 2);
  assert.ok(dpr > 1 && dpr < 1.2);
  assert.ok(dpr ** 2 * 1_600 * 800 <= 1_550_000 * (1 + 1e-12));
  assert.equal(sceneDpr("auto", 3_440, 1_440, 2), 1);
  assert.equal(sceneDpr("auto", 0, 0, Number.NaN), 1);
});
