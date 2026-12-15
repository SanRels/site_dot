import { spawnSync } from "node:child_process";
import test from "node:test";
import assert from "node:assert/strict";
import {
  hostProblem,
  cppStatus,
  timedPhase,
  isolationGuard,
  validStandard,
  configuredImage,
  labCommands,
  labScript,
  runCpp,
  runDevOps,
  runtimeStatus,
  validLabCommands,
} from "../src/server/runtime/runner.ts";

test("по умолчанию исполнение закрыто", async () => {
  delete process.env.ACADEMY_RUNTIME_ENABLED;
  process.env.ACADEMY_CPP_IMAGE =
    "registry.example/gcc@sha256:" + "a".repeat(64);
  assert.equal(configuredImage(), null);
  assert.equal((await runtimeStatus()).available, false);
  assert.equal((await runCpp("int main() {}", "", "run")).available, false);
});

test("не принимает тег вместо digest", () => {
  process.env.ACADEMY_RUNTIME_ENABLED = "1";
  process.env.ACADEMY_CPP_IMAGE = "gcc:latest";
  assert.equal(configuredImage(), null);
  delete process.env.ACADEMY_RUNTIME_ENABLED;
});

test("операции DevOps заданы закрытым словарём, среда закрыта по умолчанию", async () => {
  delete process.env.ACADEMY_RUNTIME_ENABLED;
  assert.equal(validLabCommands([]), false);
  assert.equal(validLabCommands(["unknown"]), false);
  assert.equal(validLabCommands(Array(21).fill("ls")), false);
  assert.ok(validLabCommands(labCommands));
  assert.equal(
    (await runDevOps(["ls", "write report", "check"])).available,
    false,
  );
});

test("DevOps проверяет реальный отчёт, а не только нажатие кнопки", () => {
  const script = labScript(["write report", "check"], "TEST_MARKER");
  assert.match(script, /sort > report\.txt/);
  assert.match(
    script,
    /if cmp -s report\.txt \.expected\.txt; then .+TEST_MARKER/,
  );
  assert.doesNotMatch(labScript(["check", "ls"], "TEST_MARKER"), /TEST_MARKER/);
});

test("стандарт C++ выбирается из ограниченного списка", () => {
  assert.equal(validStandard("c++17"), true);
  assert.equal(validStandard("c++20"), true);
  assert.equal(validStandard("c++03"), false);
  assert.equal(validStandard(null), false);
});

test("заранее отменённый запуск не начинает работу", async () => {
  const signal = AbortSignal.abort();
  const stopped = { available: false, reason: "Запуск отменён." };
  assert.deepEqual(
    await runCpp("int main() {}", "", "run", "c++17", signal),
    stopped,
  );
  assert.deepEqual(await runDevOps(["ls"], signal), stopped);
});

test("Сведения Podman: неизвестный, удалённый или недостаточно ограниченный хост не подходит", () => {
  const local = {
    os: "linux",
    serviceIsRemote: false,
    cgroupManager: "systemd",
    cgroupVersion: "v2",
    cgroupControllers: ["cpu", "pids", "memory"],
    security: { rootless: true, seccompEnabled: true },
  };
  const problem = (change: object) =>
    hostProblem(JSON.stringify({ host: { ...local, ...change } }));
  assert.equal(problem({}), null);
  assert.match(problem({ serviceIsRemote: true })!, /локальный/);
  assert.match(problem({ security: { rootless: false } })!, /rootless/);
  assert.match(problem({ security: { rootless: true } })!, /seccomp/);
  assert.match(problem({ cgroupManager: "cgroupfs" })!, /systemd/);
  assert.match(problem({ cgroupVersion: "v1" })!, /cgroups/);
  assert.match(problem({ cgroupControllers: ["pids", "memory"] })!, /cpu/);
  assert.match(problem({ cgroupControllers: [] })!, /pids/);
  assert.notEqual(hostProblem("{"), null);
  assert.notEqual(hostProblem("{}"), null);
});

test("Пролог проверки контейнера синтаксически корректен; ничего не исполняется", () => {
  const result = spawnSync("/bin/sh", ["-n"], {
    input: isolationGuard,
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(isolationGuard, /memory\.max/);
  assert.match(isolationGuard, /pids\.max/);
  assert.match(isolationGuard, /cpu\.max/);
  assert.match(isolationGuard, /NoNewPrivs/);
});

test("Проверка из терминала: без явного opt-in контейнерные задания не запускаются", () => {
  for (const flags of [[], ["--verify"], ["--unknown"]]) {
    const result = spawnSync(
      process.execPath,
      ["runtime/check.mjs", ...flags],
      { env: { PATH: process.env.PATH }, encoding: "utf8", timeout: 5000 },
    );
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Проверка прервана/);
    assert.doesNotMatch(
      result.stdout,
      /получено 42|Контрольные задания прошли/,
    );
  }
  const help = spawnSync(process.execPath, ["runtime/check.mjs", "--help"], {
    encoding: "utf8",
  });
  assert.equal(help.status, 0);
  assert.match(help.stdout, /--verify/);
});

test("Обёртка GNU timeout: обычные выходы 124 и 90 не подменяют таймаут и фазу", () => {
  // Только встроенная фикстура оболочки. Ни Podman, ни компилятор,
  // ни пользовательский код в этом тесте не запускаются.
  const result = spawnSync(
    "/bin/sh",
    [
      "-c",
      [
        "set -eu",
        "status_tag=STUB",
        timedPhase,
        "timed_phase compile 1s /bin/true 3>&2 4>&1",
        "timed_phase run 1s /bin/sh -c 'printf ok; printf warning >&2; exit 124' 3>&2 4>&1",
      ].join("\n"),
    ],
    { encoding: "utf8", timeout: 3000 },
  );
  assert.equal(result.status, 124);
  assert.equal(result.stdout, "ok");
  assert.deepEqual(cppStatus(result.stderr, "STUB", "run", false), {
    phase: "run",
    stderr: "warning",
    timedOut: false,
  });
  const returned90 = spawnSync(
    "/bin/sh",
    [
      "-c",
      [
        "set -eu",
        "status_tag=STUB",
        timedPhase,
        "timed_phase run 1s /bin/sh -c 'exit 90' 3>&2 4>&1",
      ].join("\n"),
    ],
    { encoding: "utf8", timeout: 3000 },
  );
  assert.equal(returned90.status, 90);
  assert.deepEqual(cppStatus(returned90.stderr, "STUB", "run", false), {
    phase: "run",
    stderr: "",
    timedOut: false,
  });
});

test("Обёртка: реальный таймаут sleep в фикстуре прерывает этап до перехода к следующему", () => {
  for (const phase of ["compile", "run"]) {
    const timed = spawnSync(
      "/bin/sh",
      [
        "-c",
        [
          "set -eu",
          "status_tag=STUB",
          timedPhase,
          "timed_phase " + phase + " 0.1s /bin/sleep 3 3>&2 4>&1",
          "printf unexpected",
        ].join("\n"),
      ],
      { encoding: "utf8", timeout: 3000 },
    );
    assert.equal(timed.status, 124);
    assert.equal(timed.stdout, "");
    const status = cppStatus(timed.stderr, "STUB", "run", false);
    assert.equal(status.phase, phase);
    assert.equal(status.timedOut, true);
    assert.doesNotMatch(status.stderr, /STUB/);
  }
  assert.equal(cppStatus("", "STUB", "run", true).timedOut, true);
});

test("Обёртка: код ошибки компиляции и потоки данных не изменяются", () => {
  const failed = spawnSync(
    "/bin/sh",
    [
      "-c",
      [
        "set -eu",
        "status_tag=STUB",
        timedPhase,
        "timed_phase compile 1s /bin/sh -c 'cat; printf error >&2; exit 2' 3>&2 4>&1",
        "printf unexpected",
      ].join("\n"),
    ],
    { encoding: "utf8", timeout: 3000, input: "Ввод\n" },
  );
  assert.equal(failed.status, 2);
  assert.equal(failed.stdout, "Ввод\n");
  assert.deepEqual(cppStatus(failed.stderr, "STUB", "run", false), {
    phase: "compile",
    stderr: "error",
    timedOut: false,
  });
});
