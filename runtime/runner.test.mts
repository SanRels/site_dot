import test from "node:test";
import assert from "node:assert/strict";
import { validStandard, configuredImage, labCommands, labScript, runCpp, runDevOps, runtimeStatus, validLabCommands } from "../src/server/runtime/runner.ts";

test("по умолчанию исполнение закрыто", async () => {
  delete process.env.ACADEMY_RUNTIME_ENABLED;
  process.env.ACADEMY_CPP_IMAGE = "registry.example/gcc@sha256:" + "a".repeat(64);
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
  assert.equal((await runDevOps(["ls", "write report", "check"])).available, false);
});

test("DevOps проверяет реальный отчёт, а не только нажатие кнопки", () => {
  const script = labScript(["write report", "check"], "TEST_MARKER");
  assert.match(script, /sort > report\.txt/);
  assert.match(script, /if cmp -s report\.txt \.expected\.txt; then .+TEST_MARKER/);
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
  assert.deepEqual(await runCpp("int main() {}", "", "run", "c++17", signal), stopped);
  assert.deepEqual(await runDevOps(["ls"], signal), stopped);
});
