import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

function temporary(t) {
  const home = mkdtempSync(join(tmpdir(), "da-local-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const project = join(home, "Dev Academy");
  mkdirSync(project);
  for (const name of [
    "start.sh",
    "stop.sh",
    "update.sh",
    "scripts",
    "src/server",
  ]) {
    cpSync(name, join(project, name), { recursive: true });
  }
  const file = join(home, "live.sqlite");
  const env = {
    PATH: process.env.PATH,
    HOME: home,
    XDG_STATE_HOME: join(home, "state"),
    XDG_DATA_HOME: join(home, "data"),
    ACADEMY_DB_PATH: file,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: "Проверка",
    GIT_AUTHOR_EMAIL: "local@example.invalid",
    GIT_COMMITTER_NAME: "Проверка",
    GIT_COMMITTER_EMAIL: "local@example.invalid",
  };
  const run = (cmd, ...args) =>
    execFileSync(cmd, args, {
      cwd: project,
      env,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  const fails = (pattern, cmd, ...args) => {
    const result = spawnSync(cmd, args, {
      cwd: project,
      env,
      encoding: "utf8",
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, pattern);
  };
  const git = (...args) => run("git", ...args);
  const init = () =>
    execFileSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "-e",
        "require('./src/server/db.ts').database().close()",
      ],
      { env },
    );
  return { project, home, run, git, init, env, file, fails };
}

test("Ярлык: путь с пробелами, существующий файл не заменяется; остановка без сервера безвредна", (t) => {
  const { home, run, env, fails } = temporary(t);
  const dir = join(home, "data/applications");
  mkdirSync(dir, { recursive: true, mode: 0o755 });
  const mode = statSync(dir).mode;
  run("./start.sh", "--install-shortcut");
  const path = join(dir, "dev-academy-local.desktop");
  assert.match(
    readFileSync(path, "utf8"),
    /Exec="[^"]+Dev Academy\/start\.sh"/,
  );
  assert.match(readFileSync(path, "utf8"), /Terminal=false/);
  assert.equal(statSync(dir).mode, mode);
  writeFileSync(path, "не заменять");
  run("./start.sh", "--install-shortcut");
  assert.equal(readFileSync(path, "utf8"), "не заменять");
  assert.match(run("./stop.sh"), /не найден/);
  env.ACADEMY_PORT = "100";
  fails(/1024/, "./start.sh", "--no-open");
});

test("До миграции: полная копия v2; неизвестная версия не изменяется", (t) => {
  const { init, file, run, home, fails } = temporary(t);
  init();
  const db = new DatabaseSync(file);
  db.exec(
    "DROP TABLE mentor_membership; DROP TABLE mentor_sessions; DROP TABLE card_tracks; DROP TABLE course_progress; DROP TABLE studio_state; DROP TABLE mentor_messages; PRAGMA user_version=2",
  );
  db.close();
  assert.match(run("node", "scripts/preflight.mjs", "migrate"), /manual-v2/);
  const files = readdirSync(join(home, "backups"));
  assert.equal(files.length, 2);
  const later = new DatabaseSync(file);
  later.exec("PRAGMA user_version=42");
  later.close();
  fails(/не поддерживает/, "node", "scripts/preflight.mjs", "migrate");
  const original = new DatabaseSync(file, { readOnly: true });
  assert.equal(original.prepare("PRAGMA user_version").get().user_version, 42);
  original.close();
});

test("Обновление: только ожидаемый origin, отслеживаемая ветка, чистая история и точный SHA; до FF делается копия", (t) => {
  const { home, project, file, git, init, run, fails } = temporary(t);
  init();
  const db = new DatabaseSync(file);
  db.prepare("INSERT INTO settings VALUES(?,?)").run("theme", '"dark"');
  db.close();
  git("init", "-b", "main");
  git("add", ".");
  git("commit", "-m", "initial");
  const old = git("rev-parse", "HEAD");
  const tree = git("rev-parse", "HEAD^{tree}");
  const latest = git("commit-tree", tree, "-p", old, "-m", "next");
  const different = git("commit-tree", tree, "-m", "unrelated");
  git("remote", "add", "origin", "https://example.invalid/wrong.git");
  const ref = "refs/remotes/origin/main";
  git("update-ref", ref, different);
  git("branch", "--set-upstream-to=origin/main");
  const apply = ["./update.sh", "--apply", latest];
  fails(/Источник origin/, ...apply);
  git("remote", "set-url", "origin", "https://github.com/SanRels/site_dot.git");
  fails(/История изменилась/, "./update.sh", "--apply", different);
  fails(/изменилась/, ...apply);
  git("update-ref", ref, latest);
  writeFileSync(join(project, "scratch"), "local");
  fails(/локальные изменения/, ...apply);
  assert.equal(git("rev-parse", "HEAD"), old);
  assert.equal(readFileSync(join(project, "scratch"), "utf8"), "local");
  rmSync(join(project, "scratch"));
  assert.match(run(...apply), /Установлено/);
  assert.equal(git("rev-parse", "HEAD"), latest);
  assert.match(run(...apply), /последняя/);
  const dir = join(home, "backups");
  const snapshots = readdirSync(dir).filter((name) => name.endsWith(".sqlite"));
  assert.equal(snapshots.length, 1);
  for (const path of [join(dir, snapshots[0]), file]) {
    const copy = new DatabaseSync(path, { readOnly: true });
    assert.equal(
      copy.prepare("SELECT value FROM settings").get().value,
      '"dark"',
    );
    copy.close();
  }
});

test("Первая установка не подсовывает резервированию пустой файл, восстановление не заменяет оригинал", (t) => {
  const { init, file, run, home } = temporary(t);
  run("node", "scripts/preflight.mjs", "migrate");
  assert.equal(existsSync(file), false);
  init();
  run("node", "scripts/preflight.mjs", "update");
  const name = readdirSync(join(home, "backups")).find((n) =>
    n.endsWith(".sqlite"),
  );
  const db = new DatabaseSync(file);
  db.exec("INSERT INTO settings VALUES ('theme','dark')");
  db.close();
  const checked = run("node", "scripts/preflight.mjs", "restore", name);
  assert.notEqual(checked, file);
  const copy = new DatabaseSync(checked, { readOnly: true });
  assert.equal(copy.prepare("SELECT count(*) AS n FROM settings").get().n, 0);
  copy.close();
  const original = new DatabaseSync(file, { readOnly: true });
  assert.equal(
    original.prepare("SELECT value FROM settings").get().value,
    "dark",
  );
  original.close();
});
