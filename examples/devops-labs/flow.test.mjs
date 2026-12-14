import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";

function session(t, id, commands, expected = 0) {
  const work = mkdtempSync("/tmp/dev-academy-launch-test-");
  t.after(() => rmSync(work, { recursive: true, force: true }));
  const result = spawnSync(
    process.execPath,
    [join(import.meta.dirname, "main.mjs"), id],
    {
      cwd: work,
      input: commands.join("\n") + "\n",
      encoding: "utf8",
      timeout: 15000,
      env: { HOME: work, PATH: "/usr/bin:/bin", LANG: "C" },
    },
  );
  assert.equal(
    result.status,
    expected,
    result.stderr || result.stdout || result.error?.message,
  );
  assert.deepEqual(
    readdirSync(work),
    [],
    "Папка запуска должна остаться пустой",
  );
  return result;
}

function journey(t, id, incorrect, solution) {
  const { stdout } = session(t, id, [
    "check",
    "hint",
    ...incorrect,
    "check",
    "reset",
    ...solution,
    "check",
    "reset",
    "check",
    "quit",
  ]);
  assert.equal(stdout.match(/Пока не готово\./g)?.length, 3, stdout);
  assert.equal(stdout.match(/Проверка пройдена/g)?.length, 1, stdout);
  assert.equal(stdout.match(/Создана новая учебная копия/g)?.length, 2, stdout);
  assert.ok(
    stdout.lastIndexOf("Пока не готово") > stdout.indexOf("Проверка пройдена"),
  );
  return stdout;
}

test("Журнал: сортировка перед uniq объединяет несоседние повторы", (t) => {
  const result = journey(t, "logs", [3, 2, 5, 8], [1, 3, 2, 6, 7, 8]);
  assert.match(result, /3 api\s+1 queue\s+2 worker/);
  assert.match(result, /Сверьте уровень/);
});

test("Права: режим 400 не даёт владельцу записывать данные, нужна пара 600 и 640", (t) => {
  const result = journey(t, "modes", [2, 3, 1], [4, 3, 1]);
  assert.match(result, /400 settings.conf\s+640 report.txt/);
  assert.match(result, /600 settings.conf\s+640 report.txt/);
});

test("Копия: архив после изменения не подменяет исходную версию", (t) => {
  const result = journey(t, "backup", [3, 4, 5, 2], [3, 5, 4, 2, 6, 7]);
  assert.match(result, /Архив содержит не исходную версию/);
  assert.match(result, /[a-f0-9]{64} +restored.csv/);
});

test("Git: чистая рабочая копия не заменяет обратный коммит", (t) => {
  const result = journey(t, "git", [1, 5], [1, 2, 4, 3, 1, 5]);
  assert.match(result, /sample_interval_seconds=30/);
  assert.match(result, /Revert "Изменить интервал"/);
});

test("Номер вне меню не становится командой; неизвестная лабораторная отклоняется", (t) => {
  const { stdout } = session(t, "logs", ["99", "check", "quit"]);
  assert.match(stdout, /Нет такого пункта/);
  assert.doesNotMatch(stdout, /Проверка пройдена/);
  const { stderr } = session(t, "unused", [], 1);
  assert.match(stderr, /Выберите одно имя/);
});
