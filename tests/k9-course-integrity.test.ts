import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  courseBlocks,
  courseTracks,
  locateCourseBlock,
  modulesFor,
  validCourseRoute,
} from "../src/content/course";
import { manualWorks } from "../src/content/manuals";
import { GET, POST } from "../src/app/api/course-check/route";
import { database } from "../src/server/db";

const size = { cpp: 10, frontend: 8, devops: 15 };
const normal = (s: string) =>
  s.trim().replace(/\s+/gu, " ").toLocaleLowerCase("ru-RU");

test("Новая программа: уникальные учебные блоки, все связи с работами и только свой маршрут", () => {
  const claimed = new Set<string>(),
    linked = new Set<string>(),
    questions = new Set<string>();
  const exclusive = { cpp: "cpp-", frontend: "web-", devops: "network-" };
  assert.deepEqual([...courseTracks].sort(), ["cpp", "devops", "frontend"]);
  for (const track of courseTracks) {
    const modules = modulesFor(track);
    assert.equal(modules.length, size[track], track);
    for (const item of modules) {
      assert.equal(item.track, track);
      assert.ok(
        !claimed.has(item.id) && item.id.startsWith(track + "-"),
        item.id,
      );
      claimed.add(item.id);
      assert.ok(
        item.title.trim() && item.goal.trim() && item.blocks.length,
        item.id,
      );
    }
    for (const { block: b, module, href } of courseBlocks(track)) {
      assert.ok(!claimed.has(b.id) && b.id.startsWith(track + "-"), b.id);
      claimed.add(b.id);
      assert.ok(validCourseRoute(href), href);
      assert.equal(locateCourseBlock(track, b.id)?.module.id, module.id);
      for (const other of courseTracks.filter((id) => id !== track)) {
        assert.equal(locateCourseBlock(other, b.id), undefined);
        assert.equal(
          validCourseRoute(
            href.replace("/course/" + track + "/", "/course/" + other + "/"),
          ),
          false,
        );
      }
      const wrongModule = modules.find((m) => m.id !== module.id);
      assert.ok(wrongModule);
      assert.equal(
        validCourseRoute(
          href.replace("/" + module.id + "/", "/" + wrongModule.id + "/"),
        ),
        false,
      );
      if (b.visual) assert.ok(b.visual.startsWith(exclusive[track]), b.visual);
      for (const id of b.workIds ?? []) {
        const work = manualWorks.find((w) => w.id === id);
        assert.equal(work?.track, track, b.id + " → " + id);
        linked.add(id);
      }
      const p = b.practice,
        e = b.example;
      for (const items of [
        b.theory,
        e.steps,
        p.hints,
        p.criteria,
        b.mistakes,
      ]) {
        assert.ok(items.length > 0 && items.every((s) => s.trim()), b.id);
        assert.equal(new Set(items.map(normal)).size, items.length, b.id);
      }
      assert.ok(b.checks.length >= 2 && p.hints.length >= 2, b.id);
      for (const value of [
        b.title,
        b.goal,
        e.language,
        e.code,
        e.result,
        p.task,
        p.solution,
      ])
        assert.ok(value.trim(), b.id);
      for (const q of b.checks) {
        const key = normal(q.question);
        assert.ok(key && q.why.trim(), b.id);
        assert.ok(!questions.has(key), b.id + ": повтор вопроса " + q.question);
        questions.add(key);
        assert.ok(
          Number.isInteger(q.answer) &&
            q.answer >= 0 &&
            q.answer < q.options.length,
          b.id,
        );
        assert.ok(
          q.options.length >= 2 && q.options.every((s) => s.trim()),
          b.id,
        );
        assert.equal(
          new Set(q.options.map(normal)).size,
          q.options.length,
          b.id,
        );
        if (track === "devops") {
          // Регрессия: раньше в контрольном вопросе был отвлекающий ответ «Цвет страницы».
          assert.ok(
            !q.options.some((s) => normal(s) === "цвет страницы"),
            b.id,
          );
        }
      }
    }
  }
  const required = manualWorks
    .filter((w) => w.track !== "devops")
    .map((w) => w.id);
  assert.deepEqual(
    required.filter((id) => !linked.has(id)),
    [],
  );
});

const host = "127.0.0.1:3109";
const origin = "http://" + host;
const request = (track: string, data?: unknown) =>
  new Request(origin + "/api/course-check?track=" + track, {
    headers: { host, origin, "content-type": "application/json" },
    method: data === undefined ? "GET" : "POST",
    body: JSON.stringify(data),
  });

test("Проверка ответов: ни один чужой вопрос не засчитывается, оценки вычисляются на сервере", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "academy-k9-course-"));
  process.env.ACADEMY_DB_PATH = join(dir, "test.sqlite");
  t.after(() => {
    database().close();
    rmSync(dir, { recursive: true, force: true });
  });
  assert.equal((await GET(request("bogus"))).status, 400);
  for (const track of courseTracks) {
    const items = courseBlocks(track);
    const get = async () => (await GET(request(track))).json();
    assert.deepEqual(await get(), { track, results: [] });
    // A textual check is scoped to the block, not a way to mark a lesson complete.
    for (const { block } of items) {
      const verify = block.practice.verify;
      const probe = (
        answer: unknown,
        scope: string = track,
        mode = "practice",
      ) =>
        POST(request(scope, { track: scope, block: block.id, mode, answer }));
      for (const other of courseTracks.filter((id) => id !== track)) {
        assert.equal((await probe("Ответ", other)).status, 404, block.id);
      }
      assert.equal(
        (await probe("Ответ", track, "unsupported")).status,
        400,
        block.id,
      );
      if (!verify) {
        assert.equal((await probe("Ответ")).status, 404, block.id);
        continue;
      }
      assert.ok(
        verify.prompt.trim() &&
          verify.explanation.trim() &&
          verify.expected.length,
        block.id,
      );
      for (const bad of [{}, null, 1, "  ", "я".repeat(501)])
        assert.equal((await probe(bad)).status, 400, block.id);
      const rejected = await (
        await probe("Неверный ответ контрольного прогона")
      ).json();
      assert.equal(rejected.correct, false, block.id);
      for (const expected of verify.expected) {
        assert.ok(expected.trim() && expected.length <= 500, block.id);
        const verdict = await (await probe(expected)).json();
        assert.deepEqual(
          verdict,
          { correct: true, explanation: verify.explanation },
          block.id,
        );
      }
    }
    assert.deepEqual(await get(), { track, results: [] });
    for (const { block } of items) {
      const id = block.id;
      const submit = (scope: string, choices: unknown) =>
        POST(request(scope, { track: scope, block: id, choices }));
      const key = block.checks.map((q) => q.answer);
      for (const other of courseTracks.filter((x) => x !== track)) {
        assert.equal((await submit(other, key)).status, 404, id);
      }
      assert.equal((await submit(track, key.slice(1))).status, 400, id);
      assert.equal(
        (await submit(track, [-1, ...key.slice(1)])).status,
        400,
        id,
      );
      assert.equal(
        (await submit(track, [block.checks[0].options.length, ...key.slice(1)]))
          .status,
        400,
        id,
      );
      for (let i = 0; i < key.length; i++) {
        const wrong = [...key];
        wrong[i] = (key[i] + 1) % block.checks[i].options.length;
        const result = await (await submit(track, wrong)).json();
        assert.equal(result.passed, false, id);
        assert.deepEqual(
          result.feedback.map((f: { correct: boolean }) => f.correct),
          key.map((_, j) => i !== j),
          id,
        );
      }
      const report = await (await submit(track, key)).json();
      assert.equal(report.passed, true, id);
      assert.deepEqual(
        report.feedback,
        block.checks.map((q) => ({ correct: true, explanation: q.why })),
        id,
      );
    }
  }
  for (const track of courseTracks) {
    const { results } = await (await GET(request(track))).json();
    const items = courseBlocks(track);
    assert.equal(results.length, items.length);
    for (const { block } of items) {
      assert.deepEqual(
        results.find((r: { blockId: string }) => r.blockId === block.id),
        { blockId: block.id, attempts: block.checks.length + 1, passed: true },
      );
    }
  }
});
