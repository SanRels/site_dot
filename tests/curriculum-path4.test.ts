import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { cppPath4 } from "../src/content/cpp-path4";
import { webPath4 } from "../src/content/web-path4";
import { opsPath4 } from "../src/content/ops-path4";
import { tracks } from "../src/content/catalog";

// Only reviewed, repository-authored lesson examples. No student code, live
// database, external network, mutable repo files or credentials are used.
function cleanRoom(
  verify: (
    run: (
      command: string,
      args: string[],
      input?: string,
      expectedStatus?: number,
      root?: boolean,
    ) => string,
    dir: string,
  ) => void,
) {
  const dir = mkdtempSync(join(tmpdir(), "dev-academy-path4-"));
  try {
    verify((command, args, input = "", expectedStatus = 0, root = false) => {
      const result = spawnSync(command, args, {
        cwd: root ? process.cwd() : dir,
        encoding: "utf8",
        input,
        timeout: 30000,
        maxBuffer: 65536,
        env: {
          NODE_ENV: "test",
          PATH: process.env.PATH,
          HOME: dir,
          TMPDIR: dir,
          LC_ALL: "C",
        },
      });
      assert.equal(
        result.status,
        expectedStatus,
        result.error?.message || result.stderr || result.stdout,
      );
      return result.stdout.trimEnd().replaceAll("\r\n", "\n");
    }, dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
test("Практикумы: привязка, явные предпосылки, разные контрольные вопросы", () => {
  for (const [id, units] of [
    ["cpp", cppPath4],
    ["frontend", webPath4],
    ["devops", opsPath4],
  ] as const) {
    const route = tracks.find((t) => t.id === id)!.lessons;
    for (const lesson of units) {
      assert.ok(lesson.prerequisites.length && lesson.example?.code);
      const pos = route.findIndex((l) => l.id === lesson.id);
      assert.ok(pos > 0);
      assert.ok(
        lesson.prerequisites.every((pre) =>
          route.slice(0, pos).some((l) => l.id === pre),
        ),
      );
      assert.equal(
        route.filter((l) => l.exercise.question === lesson.exercise.question)
          .length,
        1,
      );
      assert.ok(new Set(lesson.exercise.hints).size >= 2);
    }
  }
});
test(
  "C++17: разбор поля, отсутствие, варианты результата, фильтр, реакция теста на регрессию",
  {
    skip: spawnSync("g++", ["--version"]).status === 0 ? false : "нет g++",
  },
  () =>
    cleanRoom((run, dir) => {
      const cases: Record<string, [string, string][]> = {
        "cpp-from-chars": [
          ["42", "42"],
          ["0", "0"],
          ["100", "100"],
          ["101", "диапазон"],
          ["-1", "диапазон"],
          ["42%", "формат"],
          [" 1", "формат"],
          ["\n", "формат"],
          ["9".repeat(50), "переполнение"],
        ],
        "cpp-optional": [["", "нет данных\n0\n1.5"]],
        "cpp-variant": [["", "пусто\n0\nформат\nдиапазон"]],
        "cpp-erase-remove": [["", "5 2\n3\n0\n80\n100"]],
        "cpp-table-tests": [["", "0"]],
      };
      function compile(source: string) {
        run(
          "g++",
          [
            "-std=c++17",
            "-Wall",
            "-Wextra",
            "-pedantic",
            "-Werror",
            "-DNDEBUG",
            "-x",
            "c++",
            "-",
            "-o",
            "unit",
          ],
          source,
        );
      }
      const exe = join(dir, "unit");
      for (const l of cppPath4) {
        const source = l.example!.code;
        compile(source);
        for (const [input, expected] of cases[l.id])
          assert.equal(run(exe, [], input), expected, l.id);
        if (l.id === "cpp-table-tests") {
          compile(source.replace("v > 80", "v >= 80"));
          assert.equal(run(exe, [], "", 1), "1");
        }
      }
    }),
);
test("Фронтенд: переходы, отмена, частичный результат и настоящий статический вывод React", () =>
  cleanRoom((run) => {
    const output: Record<string, string> = {
      "web-reducer": "код 2\nтесты 1\n1",
      "web-request-id": "ready Новый каталог",
      "web-abort": "AbortError",
      "web-settled": "Таблица 3\nГрафик недоступно",
      "web-render-static":
        '<main><h1>Сводка</h1><table><caption>Число измерений</caption><tbody><tr><th scope="row">А &amp; Б</th><td>3</td></tr></tbody></table></main>',
    };
    for (const l of webPath4) {
      const code = l.example!.code;
      const show = (sample: string) =>
        run(
          process.execPath,
          ["--input-type=commonjs", "-"],
          sample,
          0,
          l.id === "web-render-static",
        );
      assert.equal(show(code), output[l.id], l.id);
      if (l.id === "web-abort") {
        assert.equal(show(code.replace("controller.abort();", "")), "Готово");
        assert.equal(
          show(
            code
              .replace("controller.abort();", "")
              .replace(
                "wait(controller.signal)",
                "controller.abort();\nwait(controller.signal)",
              ),
          ),
          "AbortError",
        );
      }
    }
  }));
test(
  "Bash: проверка статусов, взвешенная доля и свежесть данных",
  {
    skip: process.platform === "linux" ? false : "нужен GNU/Linux",
  },
  () =>
    cleanRoom((run) => {
      const bash = (program: string, status = 0) =>
        run("bash", ["--noprofile", "--norc"], program, status);
      const output: Record<string, string> = {
        "ops-pipeline-status":
          "тест: несовпадение\noff: 0 3 0\nтест: несовпадение\non: 3 3 0",
        "ops-weighted-errors": "2.00%",
        "ops-stale-sample": "UP\nSTALE\nCLOCK\nDOWN",
      };
      for (const l of opsPath4.filter((l) => l.example!.language === "bash")) {
        const code = l.example!.code;
        assert.equal(bash(code), output[l.id], l.id);
        if (l.id === "ops-weighted-errors") {
          assert.equal(bash(code.replace("'2 1' '98 1'", "")), "NO DATA");
          assert.equal(bash(code.replace("'2 1'", "'2 3'"), 2), "INVALID");
        }
      }
    }),
);
test("SQLite: независимый учебный снимок, контроль значений и отказ при несовпадении", () =>
  cleanRoom((run, dir) => {
    const snapshot = opsPath4.find((l) => l.id === "ops-db-snapshot")!.example!
      .code;
    const verify = opsPath4.find((l) => l.id === "ops-db-acceptance")!.example!
      .code;
    const [counts, file] = run(
      process.execPath,
      ["--input-type=module", "-"],
      snapshot,
    ).split("\n");
    assert.equal(counts, "2 1");
    assert.equal(dirname(dirname(file)), dir);
    const checker = join(dir, "verify.mjs");
    writeFileSync(checker, verify);
    assert.equal(run(process.execPath, [checker, file]), "OK");
    writeFileSync(checker, verify.replace("row?.v === 80", "row?.v === 81"));
    assert.equal(run(process.execPath, [checker, file], "", 1), "MISMATCH");
  }));
