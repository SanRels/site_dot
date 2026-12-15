import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { cppPlus } from "../src/content/cpp-plus";
import { frontendPlus } from "../src/content/frontend-plus";
import { opsPlus } from "../src/content/ops-plus";
import { tracks } from "../src/content/catalog";

// Regression checks for the fixed, author-maintained lesson examples only.
// Never accept submissions, arbitrary files, API input or database records.
const fresh = (run: (cwd: string) => void) => {
  const cwd = mkdtempSync(join(tmpdir(), "academy-k3-"));
  try {
    run(cwd);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
};
function check(cwd: string, executable: string, args: string[], input = "") {
  const result = spawnSync(executable, args, {
    cwd,
    encoding: "utf8",
    input,
    timeout: 30000,
    maxBuffer: 65536,
    env: {
      PATH: process.env.PATH,
      NODE_ENV: "test",
      HOME: cwd,
      TMPDIR: cwd,
      LC_ALL: "C",
    },
  });
  assert.equal(
    result.status,
    0,
    result.error?.message || result.stderr || result.stdout,
  );
  return result.stdout.trimEnd().replaceAll("\r\n", "\n");
}
test("Дополнительные занятия связаны с маршрутами и содержат две разные подсказки", () => {
  for (const [trackId, units] of [
    ["cpp", cppPlus],
    ["frontend", frontendPlus],
    ["devops", opsPlus],
  ] as const) {
    const track = tracks.find((t) => t.id === trackId)!;
    for (const lesson of units) {
      assert.ok(track.lessons.some((l) => l.id === lesson.id));
      assert.ok(lesson.prerequisites.length);
      assert.ok(new Set(lesson.exercise.hints).size >= 2, lesson.id);
      assert.ok(lesson.example?.code.trim(), lesson.id);
    }
  }
});
test(
  "C++17: пять программ курса с контрольным вводом",
  {
    skip: spawnSync("g++", ["--version"]).status === 0 ? false : "нет g++",
  },
  () =>
    fresh((cwd) => {
      const cases: Record<string, [string, string][]> = {
        "cpp-prefix": [
          ["1 3", "3"],
          ["2 2", "0"],
          ["3 2", "Ошибка"],
          ["0 4", "8"],
        ],
        "cpp-window": [
          ["3", "12"],
          ["1", "6"],
          ["5", "14"],
        ],
        "cpp-stack": [
          ["([])", "Да"],
          ["([)]", "Нет"],
          ["\n", "Да"],
          ["(", "Нет"],
        ],
        "cpp-queue": [["", "42\n17\n81"]],
        "cpp-bfs": [["", "0\n1\n1\n2\n-1"]],
      };
      for (const lesson of cppPlus) {
        check(
          cwd,
          "g++",
          [
            "-std=c++17",
            "-Wall",
            "-Wextra",
            "-pedantic",
            "-Werror",
            "-x",
            "c++",
            "-",
            "-o",
            "run",
          ],
          lesson.example!.code,
        );
        for (const [input, output] of cases[lesson.id])
          assert.equal(
            check(cwd, join(cwd, "run"), [], input),
            output,
            lesson.id,
          );
      }
    }),
);
test("Фронтенд: обработка URL и формы, выбор, снимки, сужение типа", () =>
  fresh((cwd) => {
    const output: Record<string, string> = {
      "web-query-contract": "сборка CI\nweb,ops\n?tag=web&tag=ops",
      "web-form-number": "empty —\nok 0\nok 5\nformat —\nrange —",
      "web-ts-view": "север, юг",
      "web-react-patch": "false true\ntrue false",
      "web-selected-id": "Отчёт\nИтоги\nЗапись недоступна",
    };
    for (const lesson of frontendPlus) {
      const ts = lesson.example!.language === "typescript";
      const file = ts ? "view.ts" : "example.js";
      writeFileSync(join(cwd, file), lesson.example!.code);
      if (ts)
        check(cwd, process.execPath, [
          resolve("node_modules/typescript/bin/tsc"),
          "--strict",
          "--skipLibCheck",
          "--noEmit",
          file,
        ]);
      assert.equal(
        check(cwd, process.execPath, [file]),
        output[lesson.id],
        lesson.id,
      );
    }
  }));
test(
  "GNU/Linux: пять локальных сценариев Bash на учебных данных",
  {
    skip: process.platform === "linux" ? false : "нужен GNU/Linux",
  },
  () =>
    fresh((cwd) => {
      const output: Record<string, string> = {
        "ops-uniq-groups": "2 200\n1 503\n1 200\n1 503\n---\n3 200\n2 503",
        "ops-awk-fields": "valid=3 bad=1\n5xx=33.3%",
        "ops-compare-lists": "worker\ncache",
        "ops-child-exit": "format=0\ndata=3",
        "ops-check-digest": "OK\nCHANGED",
      };
      for (const lesson of opsPlus) {
        const raw = check(
          cwd,
          "bash",
          ["--noprofile", "--norc"],
          lesson.example!.code,
        );
        if (lesson.id === "ops-check-digest")
          assert.ok(raw.startsWith(cwd + "/"));
        const lines = raw
          .split("\n")
          .slice(lesson.id === "ops-check-digest" ? 1 : 0);
        assert.equal(
          lines.map((line) => line.trimStart()).join("\n"),
          output[lesson.id],
          lesson.id,
        );
      }
    }),
);
