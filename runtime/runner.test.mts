import test from "node:test";
import assert from "node:assert/strict";
import { configuredImage, runCpp, runtimeStatus } from "../src/server/runtime/runner.ts";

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
