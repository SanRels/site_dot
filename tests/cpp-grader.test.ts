import assert from "node:assert/strict";
import { test } from "node:test";
import { cppLabs, gradeCpp, type CppResult } from "../src/content/cpp-labs";

const tests = cppLabs[0].cases;
const output = (stdout: string): CppResult => ({
  available: true,
  phase: "run",
  stdout,
  stderr: "",
  exitCode: 0,
  timedOut: false,
  outputLimited: false,
});
test("проверка C++ отличает недоступную среду, неверный ответ и успешный прогон", async () => {
  const disabled = await gradeCpp(tests, async () => ({
    available: false,
    reason: "Тестовый исполнитель отключён",
  }));
  assert.deepEqual(disabled, {
    available: false,
    error: "Тестовый исполнитель отключён",
  });
  const wrong = await gradeCpp(tests, async () => output("1\n"));
  assert.deepEqual(wrong, {
    available: true,
    passed: false,
    passedTests: 0,
    totalTests: tests.length,
    failed: { kind: "wrong-answer" },
  });
  const correct = await gradeCpp(tests, async (input) =>
    output(tests.find((c) => c.input === input)!.output.replace("\n", "\r\n")),
  );
  assert.deepEqual(correct, {
    available: true,
    passed: true,
    passedTests: tests.length,
    totalTests: tests.length,
  });
});
