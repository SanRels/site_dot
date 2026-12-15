import { spawn } from "node:child_process";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const state = process.env.ACADEMY_CONTROL;
const openBrowser = process.argv[3] === "--open";
const host = "127.0.0.1";

function shortcut() {
  const xdg = process.env.XDG_DATA_HOME;
  const dir = join(
    xdg && isAbsolute(xdg) ? xdg : join(homedir(), ".local/share"),
    "applications",
  );
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const root = process.cwd();
  if (/[\r\n]/.test(root))
    throw Error("Недопустимый перевод строки в пути к приложению.");
  const quote = (s) =>
    '"' +
    s
      .replaceAll("%", "%%")
      .replace(/["`$\\]/g, (c) => "\\" + c)
      .replaceAll("\\", "\\\\") +
    '"';
  const desktop = [
    "[Desktop Entry]",
    "Version=1.0",
    "Type=Application",
    "Name=Dev Academy",
    "Comment=Локальная учебная студия",
    "Exec=" + quote(root + "/start.sh"),
    "Icon=" + root.replaceAll("\\", "\\\\") + "/scripts/dev-academy.svg",
    "Terminal=false",
    "Categories=Development;IDE;",
    "",
  ].join("\n");
  try {
    writeFileSync(join(dir, "dev-academy-local.desktop"), desktop, {
      flag: "wx",
      mode: 0o644,
    });
    console.log("Ярлык Dev Academy создан в меню приложений.");
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    console.log("Ярлык уже существует; не перезаписываю.");
  }
}

async function pickPort() {
  for (let i = 0; i < 32; i++) {
    const port =
      1024 + ((Number(process.env.ACADEMY_PORT) - 1024 + i) % (65536 - 1024));
    const free = await new Promise((resolve, reject) => {
      const probe = createServer();
      probe.once("error", (e) =>
        e.code === "EADDRINUSE" ? resolve(false) : reject(e),
      );
      probe.listen(port, host, () => probe.close(() => resolve(true)));
    });
    if (free) return port;
  }
  throw Error("Не удалось найти свободный порт. Задайте ACADEMY_PORT.");
}

function show(url) {
  console.log("Dev Academy: " + url);
  console.log("Для остановки используйте ./stop.sh или Ctrl+C в окне сервера.");
  if (!openBrowser) return;
  const browser = spawn("xdg-open", [url], { stdio: "ignore", detached: true });
  const help = () => console.warn("Откройте указанный адрес в браузере.");
  browser.on("error", help);
  browser.on("exit", (code) => {
    if (code) help();
  });
  browser.unref();
}

// Управление через закрытый каталог пользователя. Никогда не читаем
// PID из файла и не посылаем сигналы сторонним процессам.
async function serve() {
  const nonce = randomUUID();
  const marker = state + "." + nonce + ".stop";
  const save = (url) => {
    const temp = state + "." + nonce + ".tmp";
    writeFileSync(temp, JSON.stringify({ nonce, url }), {
      flag: "wx",
      mode: 0o600,
    });
    renameSync(temp, state);
  };
  save(null);
  const port = await pickPort();
  const url = "http://" + host + ":" + port;
  let ready = false;
  let stopping = false;
  let child;
  const stop = () => {
    if (stopping) return;
    stopping = true;
    child?.kill("SIGTERM");
  };
  // Запрос относится только к текущему экземпляру; состояние лежит
  // в каталоге 0700, его публикация атомарна. Ответ — удаление записи.
  const watcher = setInterval(() => {
    if (existsSync(marker)) stop();
  }, 400);
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  process.once("SIGHUP", stop);
  child = spawn(
    "./node_modules/.bin/next",
    ["start", "--hostname", host, "--port", String(port)],
    {
      stdio: ["ignore", "inherit", "inherit"],
      env: { ...process.env, NODE_ENV: "production" },
    },
  );
  let ended = false;
  const exit = new Promise((resolve) => {
    child.once("error", () => {
      ended = true;
      resolve(null);
    });
    child.once("close", (code) => {
      ended = true;
      resolve(code);
    });
  });
  try {
    const deadline = Date.now() + 60000;
    while (!ended && !stopping) {
      if (Date.now() > deadline)
        throw Error(
          "База не открылась за минуту. Проверьте права на каталог данных и резервные копии.",
        );
      try {
        const response = await fetch(url + "/api/state", {
          signal: AbortSignal.timeout(2000),
          redirect: "error",
        });
        if (
          response.ok &&
          Array.isArray((await response.json()).completed) &&
          !ended &&
          !stopping
        ) {
          ready = true;
          save(url);
          show(url);
          break;
        }
      } catch {
        /* сервер ещё загружается */
      }
      await sleep(250);
    }
    const code = await exit;
    if (!stopping && (!ready || code !== 0))
      throw Error(
        "Сервер остановился. Проверьте журнал запуска и доступность порта.",
      );
  } finally {
    if (!ended) {
      stop();
      await exit;
    }
    clearInterval(watcher);
    unlinkSync(state);
    if (existsSync(marker)) unlinkSync(marker);
  }
}

function current() {
  try {
    const stat = lstatSync(state);
    if (
      !stat.isFile() ||
      stat.size > 256 ||
      stat.uid !== process.getuid() ||
      (stat.mode & 0o077) !== 0
    )
      throw Error("Неизвестный файл состояния. Операция отменена.");
    const { nonce, url } = JSON.parse(readFileSync(state, "utf8"));
    if (
      !/^[0-9a-f-]{36}$/.test(nonce) ||
      (url !== null && !/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(url))
    )
      throw Error("Некорректное состояние приложения.");
    return { nonce, url };
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

async function control(command) {
  const instance = current();
  if (command === "stop") {
    if (!instance)
      throw Error(
        "Идёт установка, сборка или обновление. Дождитесь окончания.",
      );
    const marker = state + "." + instance.nonce + ".stop";
    try {
      writeFileSync(marker, "", { flag: "wx", mode: 0o600 });
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
    for (let i = 0; i < 150; i++) {
      if (current()?.nonce !== instance.nonce) {
        console.log("Dev Academy остановлена.");
        return;
      }
      await sleep(100);
    }
    throw Error("Сервер ещё останавливается. Проверьте окно приложения.");
  } else if (instance?.url) show(instance.url);
  else
    console.log(
      "Эта копия уже запускается, обновляется или завершает работу. Повторите команду немного позже.",
    );
}

try {
  if (!state) throw Error("Используйте ./start.sh или ./stop.sh.");
  switch (process.argv[2]) {
    case "prepare":
      if (current()) unlinkSync(state);
      break;
    case "shortcut":
      shortcut();
      break;
    case "serve":
      await serve();
      break;
    case "stop":
      await control("stop");
      break;
    case "existing":
      await control("status");
      break;
    default:
      throw Error("Используйте ./start.sh или ./stop.sh.");
  }
} catch (error) {
  console.error("Не удалось выполнить команду Dev Academy:", error.message);
  process.exitCode = 1;
}
