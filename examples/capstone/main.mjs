// Независимый учебный сервис. Значения HTTP не выбирают команды или файлы.
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  closeSync,
  constants,
  existsSync,
  fstatSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readSync,
  rmSync,
} from "node:fs";
import { createServer } from "node:http";
import { homedir, tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { DatabaseSync, backup } from "node:sqlite";

const root = import.meta.dirname;
const filename = "readings.sqlite";
const limit = 10000;

function privateDirectory(dir) {
  if (!isAbsolute(dir))
    throw Error("Нужен абсолютный путь к каталогу учебных данных.");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const stat = lstatSync(dir);
  if (
    !stat.isDirectory() ||
    stat.uid !== process.getuid() ||
    stat.mode & 0o077
  ) {
    throw Error("Нужен отдельный личный каталог с правами 700.");
  }
}

// Только авторский исходник из этой поставки, не решение из редактора.
export function compile() {
  const source = readFileSync(join(root, "telemetry.cpp"));
  const expected =
    "dc065365c76165f099a9043cb397ffef2bf09644f8799cbd760338ea297e6cab";
  if (createHash("sha256").update(source).digest("hex") !== expected)
    throw Error(
      "Исходник эталона изменён. Возьмите проверенную копию проекта.",
    );
  const work = mkdtempSync(join(tmpdir(), "academy-reference-"));
  const clean = () => rmSync(work, { recursive: true, force: true });
  const options = {
    cwd: work,
    encoding: "utf8",
    maxBuffer: 2 * 1024 * 1024,
    env: { PATH: "/usr/bin:/bin", LANG: "C", TMPDIR: work, HOME: work },
    stdio: ["pipe", "pipe", "pipe"],
  };
  const exe = join(work, "telemetry");
  try {
    execFileSync(
      "/usr/bin/g++",
      [
        "-std=c++17",
        "-Wall",
        "-Wextra",
        "-Werror",
        "-pedantic",
        "-x",
        "c++",
        "-",
        "-o",
        exe,
      ],
      { ...options, input: source, timeout: 30000 },
    );
  } catch {
    clean();
    throw Error(
      "Не удалось собрать пример. Проверьте /usr/bin/g++ с поддержкой C++17 и временный каталог.",
    );
  }
  return {
    clean,
    run(mode, input) {
      if (
        !["validate", "summary"].includes(mode) ||
        Buffer.byteLength(input) > 1024 * 1024
      )
        throw Error("Проверьте входные данные.");
      try {
        return execFileSync(exe, [mode], { ...options, timeout: 3000, input });
      } catch {
        throw Error(
          "Ошибка обработки: проверьте данные и предел 10 000 строк.",
        );
      }
    },
  };
}

function open(dir, writing = false) {
  privateDirectory(dir);
  const path = join(dir, filename);
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (stat && !stat.isFile()) throw Error("База должна быть обычным файлом.");
  const db = new DatabaseSync(path, { readOnly: !writing, timeout: 1000 });
  try {
    db.exec("PRAGMA trusted_schema=OFF;");
    if (!stat && writing)
      db.exec(`
      BEGIN IMMEDIATE;
      CREATE TABLE readings(
        id INTEGER PRIMARY KEY CHECK(id BETWEEN 1 AND 2147483647),
        device TEXT NOT NULL CHECK(length(device) BETWEEN 1 AND 48 AND device NOT GLOB '*[^a-zA-Z]*'),
        value INTEGER NOT NULL CHECK(value BETWEEN 0 AND 100)
      ) STRICT;
      PRAGMA application_id=1145132097;
      PRAGMA user_version=1;
      COMMIT;
    `);
    if (
      db.prepare("PRAGMA application_id").get().application_id !== 1145132097 ||
      db.prepare("PRAGMA user_version").get().user_version !== 1
    )
      throw Error("Неизвестная база телеметрии.");
    return db;
  } catch (e) {
    db.close();
    throw e;
  }
}

function csv(path) {
  const fd = openSync(
    path,
    constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
  );
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.size > 1024 * 1024)
      throw Error("Нужен обычный CSV до 1 МиБ.");
    const data = Buffer.alloc(stat.size);
    if (readSync(fd, data) !== stat.size || fstatSync(fd).size !== stat.size)
      throw Error("CSV изменился во время чтения.");
    return data;
  } finally {
    closeSync(fd);
  }
}

export function load(engine, dir, path) {
  const validated = engine.run("validate", csv(path)).trimEnd();
  const items = validated
    ? validated.split("\n").map((line) => JSON.parse(line))
    : [];
  const db = open(dir, true);
  const report = {
    operation: randomUUID(),
    accepted: 0,
    duplicates: 0,
    rejected: 0,
    invalidLines: [],
  };
  try {
    db.exec("BEGIN IMMEDIATE");
    const insert = db.prepare(
      "INSERT INTO readings VALUES(?,?,?) ON CONFLICT(id) DO NOTHING",
    );
    items.forEach((item, index) => {
      if (!item) {
        report.rejected++;
        report.invalidLines.push(index + 1);
      } else if (insert.run(...item).changes) report.accepted++;
      else report.duplicates++;
    });
    if (db.prepare("SELECT COUNT(*) AS n FROM readings").get().n > limit)
      throw Error("В базе допускается до 10 000 строк.");
    db.exec("COMMIT");
    return report;
  } catch (e) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw e;
  } finally {
    db.close();
  }
}

export function summary(engine, dir) {
  const db = open(dir);
  try {
    const rows = db
      .prepare("SELECT id,device,value FROM readings ORDER BY id LIMIT 10001")
      .all();
    if (rows.length > limit) throw Error("Превышен предел измерений.");
    const input = rows
      .map((row) => [row.id, row.device, row.value].join(","))
      .join("\n");
    return JSON.parse(engine.run("summary", input));
  } finally {
    db.close();
  }
}

export async function snapshot(dir) {
  const source = open(dir);
  try {
    const name = "snapshot-" + randomUUID() + ".sqlite";
    await backup(source, join(dir, name));
    return name;
  } finally {
    source.close();
  }
}

export async function restore(dir, name) {
  privateDirectory(dir);
  if (
    !/^snapshot-[0-9a-f-]{36}\.sqlite$/.test(name) ||
    !lstatSync(join(dir, name)).isFile()
  )
    throw Error("Укажите имя собственной копии из каталога телеметрии.");
  const source = new DatabaseSync(join(dir, name), { readOnly: true });
  try {
    source.exec("PRAGMA trusted_schema=OFF; PRAGMA query_only=ON;");
    if (
      source.prepare("PRAGMA application_id").get().application_id !==
        1145132097 ||
      source.prepare("PRAGMA user_version").get().user_version !== 1 ||
      source.prepare("PRAGMA integrity_check(1)").get().integrity_check !== "ok"
    )
      throw Error("Снимок не прошёл проверку.");
    const copy = mkdtempSync(join(dir, "restored-"));
    await backup(source, join(copy, filename));
    return copy;
  } finally {
    source.close();
  }
}

export async function serve(engine, dir, port = 4317, log = console.log) {
  if (
    !Number.isInteger(port) ||
    port < 0 ||
    (port > 0 && port < 1024) ||
    port > 65535
  )
    throw Error("Нужен порт от 1024 до 65535 или 0.");
  const assets = new Map(
    [
      ["/", ["index.html", "text/html"]],
      ["/style.css", ["style.css", "text/css"]],
      ["/app.js", ["app.js", "text/javascript"]],
    ].map(([url, [file, type]]) => [
      url,
      [readFileSync(join(root, "public", file)), type],
    ]),
  );
  let requests = 0,
    errors = 0;
  const server = createServer(
    { requestTimeout: 5000, headersTimeout: 5000 },
    (req, res) => {
      const start = performance.now();
      const send = (code, payload, type = "application/json") => {
        res.writeHead(code, {
          "Content-Type": type + "; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
          "Cross-Origin-Resource-Policy": "same-origin",
          "Content-Security-Policy":
            "default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
        });
        res.end(
          type === "application/json" ? JSON.stringify(payload) : payload,
        );
      };
      const host = "127.0.0.1:" + server.address().port;
      if (
        req.headers.host !== host ||
        (req.headers.origin && req.headers.origin !== "http://" + host) ||
        ![undefined, "none", "same-origin"].includes(
          req.headers["sec-fetch-site"],
        )
      )
        return send(403, { error: "Только локальный доступ." });
      if (req.method !== "GET")
        return send(405, { error: "Доступно только чтение." });
      if (assets.has(req.url)) return send(200, ...assets.get(req.url));
      if (req.url === "/metrics") return send(200, { requests, errors });
      if (req.url !== "/api/v1/summary")
        return send(404, { error: "Маршрут не найден." });
      requests++;
      try {
        send(200, summary(engine, dir));
      } catch {
        errors++;
        send(503, { error: "Сводка временно недоступна." });
      }
      log(
        JSON.stringify({
          event: "summary",
          status: res.statusCode,
          durationMs: Math.round(performance.now() - start),
        }),
      );
    },
  );
  server.maxConnections = 16;
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  return server;
}

async function main() {
  process.umask(0o077);
  const xdg = process.env.XDG_DATA_HOME;
  const dir =
    process.env.CAPSTONE_HOME ||
    join(
      xdg && isAbsolute(xdg) ? xdg : join(homedir(), ".local/share"),
      "dev-academy-capstone",
    );
  const [mode = "demo", path, ...extra] = process.argv.slice(2);
  if (extra.length || (path && !["import", "restore"].includes(mode)))
    throw Error("Неожиданные параметры.");
  if (mode === "backup") return console.log(await snapshot(dir));
  if (mode === "restore" && path)
    return console.log(
      "Восстановлено в отдельный каталог CAPSTONE_HOME:",
      await restore(dir, path),
    );
  if (mode === "init") {
    open(dir, true).close();
    return console.log("База подготовлена.");
  }
  if (!["demo", "serve", "import"].includes(mode))
    throw Error(
      "Команды: demo, init, import [файл.csv], serve, backup, restore <имя снимка>.",
    );
  const engine = compile();
  process.once("exit", engine.clean);
  if (
    mode === "import" ||
    (mode === "demo" && !existsSync(join(dir, filename)))
  ) {
    console.log(
      JSON.stringify(load(engine, dir, path || join(root, "readings.csv"))),
    );
    if (mode === "import") return;
  }
  const server = await serve(
    engine,
    dir,
    Number(process.env.CAPSTONE_PORT || 4317),
  );
  console.log(
    "Откройте http://127.0.0.1:" +
      server.address().port +
      " · Остановка: Ctrl+C",
  );
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => server.close());
}

if (import.meta.main)
  main().catch((e) => {
    console.error(
      "Не удалось запустить пример:",
      e.code === "EADDRINUSE"
        ? "Порт занят. Укажите CAPSTONE_PORT=0."
        : e.code
          ? "Проверьте наличие файлов и доступ к каталогу данных."
          : e.message,
    );
    process.exitCode = 1;
  });
