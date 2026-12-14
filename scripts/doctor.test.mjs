import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { EventEmitter } from "node:events";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { Readable } from "node:stream";
import {
  cgroupReport,
  modelReport,
  ollamaReport,
  systemName,
} from "./doctor.mjs";

test("ОС: Arch не означает установленную Omarchy, посторонние строки скрыты", () => {
  assert.match(systemName('NAME=private\nID="arch"'), /^Arch Linux/);
  assert.match(systemName("ID=omarchy"), /^Omarchy/);
  assert.equal(systemName("PRETTY_NAME=private\nID=debian"), "Linux (debian)");
  assert.doesNotMatch(systemName('ID="sensitive data"'), /sensitive/);
});

test("Квоты хоста не являются доказательством изоляции контейнера", () => {
  const values = {
    "cgroup.controllers": "cpu memory",
    "cpu.max": "80000 100000",
    "memory.max": "max",
    "pids.max": "private",
  };
  const report = cgroupReport(
    "0::/private.slice",
    (path) => values[basename(path)],
  );
  assert.match(report, /cpu.max=80000 100000/);
  assert.match(report, /memory.max=max/);
  assert.match(report, /pids.max=неизвестно.*делегирование не подтверждено/);
  assert.doesNotMatch(report, /private/);
  assert.match(
    cgroupReport("0::/../other", () => assert.fail()),
    /не удалось/,
  );
});

test("Ollama: нет запроса без разрешения, один локальный GET по разрешению", async () => {
  assert.match(
    await ollamaReport(false, () => assert.fail()),
    /не проверялась/,
  );
  let count = 0;
  let observed;
  const fixture = (options, respond) => {
    observed = options;
    count++;
    const response = Readable.from([
      Buffer.from(
        JSON.stringify({
          models: [
            { name: "qwen3.5:9b" },
            { name: "personal-model" },
            { name: "large:cloud" },
            { name: "other", remote_model: "cloud" },
            { name: "alias", remote_host: "private" },
          ],
        }),
      ),
    ]);
    response.statusCode = 200;
    respond(response);
    return new EventEmitter();
  };
  const msg = await ollamaReport(true, fixture);
  assert.equal(count, 1);
  assert.deepEqual(
    [observed.host, observed.port, observed.path, observed.agent],
    ["127.0.0.1", 11434, "/api/tags", false],
  );
  assert.match(msg, /в ответе: 2.*qwen3\.5:9b — есть в списке/);
  assert.match(msg, /qwen3\.5:4b — не найден/);
  assert.doesNotMatch(msg, /personal|private|other|large/);
  assert.match(
    modelReport(
      JSON.stringify({
        models: [{ name: "qwen3.5:9b", remote_host: "private" }],
      }),
    ),
    /qwen3\.5:9b — не найден/,
  );
});

test("Ollama: различает точные теги 9B и 4B, не раскрывает чужие алиасы", () => {
  const values = [
    null,
    {},
    { name: "qwen3.5:9b", remote_model: "cloud" },
    { name: "qwen3.5:9b-preview" },
    { name: "qwen3.5:4b" },
    { name: "qwen3.5:4b" },
  ];
  const msg = modelReport(JSON.stringify({ models: values }));
  assert.match(
    msg,
    /в ответе: 2.*qwen3\.5:9b — не найден.*qwen3\.5:4b — есть в списке/,
  );
  assert.doesNotMatch(msg, /preview|cloud/);
  const both = modelReport(
    JSON.stringify({ models: [...values, { name: "qwen3.5:9b" }] }),
  );
  assert.match(
    both,
    /qwen3\.5:9b — есть в списке.*qwen3\.5:4b — есть в списке/,
  );
});

test("Ollama: отказ, перенаправление и некорректный ответ не раскрывают данные", async () => {
  let calls = 0;
  for (const [statusCode, body] of [
    [307, ""],
    [200, "not-json-private"],
    [200, "x".repeat(1000001)],
    [200, "{}"],
  ]) {
    const msg = await ollamaReport(true, (_, respond) => {
      calls++;
      const response = Readable.from([Buffer.from(body)]);
      response.statusCode = statusCode;
      response.headers = { location: "https://private.invalid/" };
      respond(response);
      return new EventEmitter();
    });
    assert.match(msg, /недоступен|не удалось/);
    assert.doesNotMatch(msg, /private|есть в списке/);
  }
  assert.equal(calls, 4);
  const msg = await ollamaReport(true, () => {
    throw Error("private-path");
  });
  assert.doesNotMatch(msg, /private/);
});

function sandbox(t) {
  const root = mkdtempSync(join(tmpdir(), "academy-doctor-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const project = join(root, "Dev Academy");
  const bin = join(root, "bin");
  mkdirSync(join(project, "scripts"), { recursive: true });
  mkdirSync(bin);
  for (const name of [
    "start.sh",
    "scripts/start-local.sh",
    "scripts/doctor.mjs",
    "package.json",
    "package-lock.json",
  ])
    cpSync(name, join(project, name));
  const env = {
    PATH: bin,
    HOME: root,
    XDG_STATE_HOME: join(root, "state"),
    XDG_DATA_HOME: join(root, "data"),
    ACADEMY_DB_PATH: join(root, "personal.sqlite"),
    ACADEMY_CPP_IMAGE: "private",
    ACADEMY_RUNTIME_ENABLED: "1",
    NODE_COMPILE_CACHE: join(root, "nodecache"),
    NODE_OPTIONS: "--require=/private/not-a-module",
    NODE_DEBUG: "http",
  };
  writeFileSync(env.ACADEMY_DB_PATH, "private-database");
  writeFileSync(join(project, ".env"), "ACADEMY_OLLAMA=1\n");
  for (const name of [
    "bash",
    "dirname",
    "cut",
    "sort",
    "stat",
    "find",
    "xargs",
    "mkdir",
    "sha256sum",
    "uname",
    "flock",
  ])
    symlinkSync(join("/usr/bin", name), join(bin, name));
  function run(...args) {
    const result = spawnSync("./start.sh", ["--doctor", ...args], {
      cwd: project,
      env,
      encoding: "utf8",
      timeout: 5000,
    });
    assert.ifError(result.error);
    assert.doesNotMatch(
      result.stdout + result.stderr,
      /private|personal|academy-doctor-/i,
    );
    for (const entry of ["state", "data", "nodecache", "unexpected"])
      assert.equal(existsSync(join(root, entry)), false);
    assert.equal(readFileSync(env.ACADEMY_DB_PATH, "utf8"), "private-database");
    return result;
  }
  return { root, project, bin, env, run };
}

test("Диагностика до npm ci: без XDG, общего файла окружения или вызова сторонних инструментов", (t) => {
  const { root, project, bin, run } = sandbox(t);
  symlinkSync(process.execPath, join(bin, "node"));
  const npm = join(root, "npm");
  mkdirSync(join(npm, "bin"), { recursive: true });
  writeFileSync(
    join(npm, "package.json"),
    JSON.stringify({ name: "npm", version: "10.0.0" }),
  );
  const stub =
    '#!/usr/bin/env bash\nprintf unexpected > "$HOME/unexpected"\nexit 1\n';
  writeFileSync(join(npm, "bin/npm-cli.js"), stub, { mode: 0o755 });
  symlinkSync(join(npm, "bin/npm-cli.js"), join(bin, "npm"));
  for (const name of ["git", "docker", "kind", "kubectl", "ollama"])
    writeFileSync(join(bin, name), stub, { mode: 0o755 });
  const before = readdirSync(project, { recursive: true });
  const result = run();
  assert.equal(result.status, process.getuid() === 0 ? 1 : 0);
  assert.match(result.stdout, /npm 10.0.0/);
  assert.match(result.stdout, /понадобится npm ci/);
  assert.match(result.stdout, /Необязательно/);
  assert.match(result.stdout, /Ollama: не проверялась/);
  assert.deepEqual(readdirSync(project, { recursive: true }), before);
  writeFileSync(
    join(npm, "package.json"),
    JSON.stringify({ name: "npm", version: "9.9.9" }),
  );
  assert.equal(run().status, 1);
});

test("Диагностика: ошибка аргументов, отсутствующие Node и npm, неверный порт", (t) => {
  const { run, bin, env } = sandbox(t);
  assert.equal(run("--open").status, 2);
  const noNode = run();
  assert.equal(noNode.status, 1);
  assert.match(noNode.stderr, /Node.js 24.14/);
  symlinkSync(process.execPath, join(bin, "node"));
  env.ACADEMY_PORT = "private";
  const missing = run();
  assert.equal(missing.status, 1);
  assert.match(missing.stdout, /Блокер запуска: .*npm/);
  assert.match(missing.stdout, /Блокер запуска: .*ACADEMY_PORT/);
});
