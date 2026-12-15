import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { tracks, projects, validateCurriculum } from "../src/content/catalog";
import { kits, checkSummary } from "../src/content/project-kits";
test("Маршруты и мастерские: все ссылки ведут на опубликованные уроки, стартовые файлы имеют безопасные уникальные ключи", () => {
  assert.deepEqual(validateCurriculum(), []);
  const lessonIds = new Set(
    tracks.flatMap((track) => track.lessons.map((l) => l.id)),
  );
  const projectIds = projects.map((p) => p.id);
  assert.deepEqual(projectIds.sort(), Object.keys(kits).sort());
  const keys = new Set<string>();
  for (const p of projects) {
    const kit = kits[p.id];
    assert.ok(
      p.milestones.length >= 3 &&
        p.acceptance.length >= 3 &&
        kit.plan.length >= 3 &&
        kit.hints.length >= 2,
      p.id,
    );
    assert.ok(
      kit.prerequisites.length &&
        kit.prerequisites.every((key) => lessonIds.has(key)),
      p.id,
    );
    assert.ok(Object.keys(kit.files).length >= 2, p.id);
    for (const [name, content] of Object.entries(kit.files)) {
      assert.match(name, /^[a-zA-Z0-9][a-zA-Z0-9._-]+$/);
      assert.ok(content.trim() && content.length <= 64000);
      const key = "workfile." + p.id + "." + name;
      assert.ok(key.length <= 128 && !keys.has(key));
      keys.add(key);
    }
  }
});
test("Сквозной проект: контрольные данные, загрузка дважды, реальный запрос SQLite и ошибки формы ответа", () => {
  const files = kits["capstone-telemetry"].files;
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(files["schema.sql"]);
    const insert = db.prepare(
      "INSERT INTO readings VALUES(?,?,?) ON CONFLICT(id) DO NOTHING",
    );
    for (let i = 0; i < 2; ++i)
      for (const line of files["readings.csv"].trim().split("\n")) {
        const m = /^([1-9]\d*),([a-zA-Z]+),(\d+)$/.exec(line);
        if (m && Number(m[3]) <= 100)
          insert.run(Number(m[1]), m[2], Number(m[3]));
      }
    const rows = db
      .prepare(
        "SELECT device, COUNT(*) AS count, MIN(value) AS min, MAX(value) AS max, AVG(value) AS mean, SUM(CASE WHEN value>80 THEN 1 ELSE 0 END) AS alerts FROM readings GROUP BY device ORDER BY device",
      )
      .all();
    assert.equal(rows.length, 2);
    assert.deepEqual(checkSummary(JSON.stringify(rows)), []);
    assert.deepEqual(checkSummary(JSON.stringify(rows.slice().reverse())), []);
    for (const raw of [
      "null",
      "{}",
      "{",
      "[null,1]",
      files["summary.json"],
      "x".repeat(64001),
      JSON.stringify([rows[1], rows[1]]),
    ])
      assert.ok(checkSummary(raw).length);
    for (const key of ["mean", "alerts", "min", "max", "count", "device"])
      assert.ok(
        checkSummary(JSON.stringify([{ ...rows[0], [key]: 0 }, rows[1]]))
          .length,
        key,
      );
  } finally {
    db.close();
  }
});
