// Проверка до npm ci. Только встроенные модули, без открытия SQLite и загрузки .env.
import { createHash } from "node:crypto";
import {
  accessSync,
  constants,
  readFileSync,
  realpathSync,
  statSync,
} from "node:fs";
import { get } from "node:http";
import { isBuiltin } from "node:module";
import { dirname, isAbsolute, join } from "node:path";

function text(path, max = 16384) {
  try {
    const stat = statSync(path);
    if (!stat.isFile() || stat.size > max) return "";
    return readFileSync(path, "utf8").slice(0, max);
  } catch {
    return "";
  }
}

function executable(path) {
  try {
    accessSync(path, constants.X_OK);
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

function binary(name) {
  // Не запускаем ни версии инструментов, ни обёртки, способные обращаться к сети.
  for (const dir of (process.env.PATH || "").split(":")) {
    if (!isAbsolute(dir)) continue;
    const path = join(dir, name);
    if (executable(path)) return path;
  }
}

function npmVersion(path) {
  if (!path) return null;
  try {
    const actual = realpathSync(path);
    if (!actual.endsWith("/bin/npm-cli.js")) return null;
    const bin = dirname(actual);
    const pkg = JSON.parse(text(join(bin, "..", "package.json"), 65536));
    if (
      pkg.name === "npm" &&
      typeof pkg.version === "string" &&
      /^\d+\.\d+\.\d+$/.test(pkg.version)
    )
      return pkg.version;
  } catch {
    /* Не печатаем пути и сообщения ОС. */
  }
  return null;
}

export function systemName(release) {
  const id = /^ID=["']?([a-z0-9._-]{1,48})["']?$/m.exec(release)?.[1];
  if (id === "arch") return "Arch Linux (также основа Omarchy)";
  if (id === "omarchy") return "Omarchy / Arch Linux";
  return id ? "Linux (" + id + ")" : "Linux, дистрибутив не определён";
}

export function cgroupReport(raw, read = text) {
  const path = /^0::(\/[^\n]*)$/m.exec(raw)?.[1];
  if (!path || path.split("/").includes(".."))
    return "cgroups v2: не удалось определить группу процесса.";
  const base = join("/sys/fs/cgroup", path);
  const controllers = read(join(base, "cgroup.controllers"))
    .trim()
    .split(/\s+/);
  const labels = ["cpu", "memory", "pids"].map((key) => {
    const value = read(join(base, key + ".max")).trim();
    const pattern =
      key === "cpu" ? /^(?:max|\d{1,20}) \d{1,20}$/ : /^(?:max|\d{1,20})$/;
    const shown = pattern.test(value) ? value : "неизвестно";
    return (
      key +
      ".max=" +
      shown +
      (controllers.includes(key) ? "" : " (делегирование не подтверждено)")
    );
  });
  return (
    "cgroups v2 текущего процесса: " +
    labels.join("; ") +
    ". Не доказательство квот контейнера."
  );
}

// Из списка показываем только наличие двух рекомендованных локальных тегов.
// Не выводим неизвестные имена, метаданные и адреса моделей.
export function modelReport(body) {
  const { models } = JSON.parse(body);
  if (!Array.isArray(models)) throw Error("Нет списка");
  const names = new Set(
    models
      .filter(
        (m) =>
          m &&
          !m.remote_host &&
          !m.remote_model &&
          typeof m.name === "string" &&
          /^[\w./:-]{1,120}$/.test(m.name) &&
          !/(^|[:/-])cloud(?:$|:)/i.test(m.name),
      )
      .map((m) => m.name),
  );
  const tags = ["qwen3.5:9b", "qwen3.5:4b"]
    .map(
      (name) =>
        name + " — " + (names.has(name) ? "есть в списке" : "не найден"),
    )
    .join("; ");
  return (
    "Ollama отвечает; локальных тегов в ответе: " +
    names.size +
    ". " +
    tags +
    ". Версию службы и первый ответ проверьте в мастере «Настроить Ollama»."
  );
}

export async function ollamaReport(enabled, request = get) {
  if (!enabled)
    return "Ollama: не проверялась. Для локальной проверки: ACADEMY_OLLAMA=1 ./start.sh --doctor";
  const signal = AbortSignal.timeout(1800);
  try {
    const response = await new Promise((resolve, reject) => {
      // Числовой loopback, отдельный сокет без прокси. node:http не следует редиректам.
      request(
        {
          host: "127.0.0.1",
          family: 4,
          port: 11434,
          path: "/api/tags",
          agent: false,
          signal,
        },
        resolve,
      ).on("error", reject);
    });
    try {
      if (response.statusCode !== 200)
        return "Ollama: локальный список недоступен. Перенаправления запрещены.";
      const chunks = [];
      let bytes = 0;
      for await (const chunk of response) {
        bytes += chunk.length;
        if (bytes > 1000000) throw Error("Слишком большой ответ");
        chunks.push(chunk);
      }
      return modelReport(Buffer.concat(chunks).toString("utf8"));
    } finally {
      response.destroy();
    }
  } catch {
    return "Ollama: не удалось подтвердить локальный список моделей. Проверьте запуск Ollama, обучение доступно и без неё.";
  }
}

function cachedInstall(lock) {
  return (
    executable("node_modules/.bin/next") &&
    text("node_modules/.academy-lock").trim() ===
      createHash("sha256").update(lock).digest("hex")
  );
}

export async function doctor() {
  const lines = ["Dev Academy · локальная диагностика без установки"];
  let failures = 0;
  function check(ok, good, bad) {
    if (!ok) failures++;
    lines.push(ok ? "Готово: " + good : "Блокер запуска: " + bad);
  }
  check(
    process.platform === "linux",
    systemName(text("/etc/os-release") || text("/usr/lib/os-release")),
    "для стартовых скриптов нужен Linux.",
  );
  check(
    process.getuid?.() > 0,
    "обычный пользователь.",
    "запускайте от обычного пользователя без sudo.",
  );
  check(
    isBuiltin("node:sqlite"),
    "Node.js " + process.versions.node + ", встроенная SQLite.",
    "нужна сборка Node.js 24.14+ с node:sqlite.",
  );
  const npm = binary("npm");
  const version = npmVersion(npm);
  if (npm && !version) {
    lines.push(
      "Не проверено: npm найден через обёртку. Сверьте npm --version (нужен 10+).",
    );
  } else {
    check(
      version && Number(version.split(".")[0]) >= 10,
      "npm " + version,
      "проверьте установку npm 10 или новее.",
    );
  }
  const packages = {
    find: "findutils",
    xargs: "findutils",
    flock: "util-linux",
    sha256sum: "coreutils",
    stat: "coreutils",
    sort: "coreutils",
    cut: "coreutils",
    mkdir: "coreutils",
    uname: "coreutils",
  };
  const missing = Object.keys(packages).filter((k) => !binary(k));
  check(
    !missing.length,
    "системные утилиты запуска.",
    "нет команд " +
      missing.join(", ") +
      ". Проверьте пакеты: " +
      [...new Set(missing.map((k) => packages[k]))].join(", ") +
      ".",
  );
  const port = process.env.ACADEMY_PORT || "3000";
  check(
    /^\d{1,5}$/.test(port) && Number(port) >= 1024 && Number(port) <= 65535,
    "начальный порт в диапазоне 1024–65535.",
    "укажите ACADEMY_PORT от 1024 до 65535.",
  );
  const lock = text("package-lock.json", 16000000);
  check(
    lock && text("package.json"),
    "манифест и lock-файл присутствуют.",
    "скачайте полную копию проекта с package-lock.json.",
  );
  if (lock)
    lines.push(
      cachedInstall(lock)
        ? "Маркер установки совпадает. Это не проверка полной сборки или работы офлайн."
        : "При обычном запуске понадобится npm ci. Для первой установки подготовьте доступ к сети.",
    );
  lines.push("Необязательно для запуска академии:");
  for (const [name, role] of [
    ["git", "обновления и практика"],
    ["docker", "контейнеры"],
    ["kind", "локальный кластер"],
    ["kubectl", "управление кластером"],
    ["ollama", "локальный наставник"],
  ]) {
    lines.push(
      "• " +
        name +
        " (" +
        role +
        "): " +
        (binary(name) ? "команда найдена." : "команда не найдена."),
    );
  }
  lines.push("• " + cgroupReport(text("/proc/self/cgroup")));
  const podman = executable("/usr/bin/podman");
  lines.push(
    "• Podman: " +
      (podman
        ? "команда найдена."
        : "нет исполняемого /usr/bin/podman; изолированный запуск недоступен."),
  );
  lines.push(
    "• Изоляция: rootless, seccomp и квоты контейнера не проверялись. Контейнеры не запускались.",
  );
  if (podman) {
    lines.push(
      process.env.ACADEMY_RUNTIME_ENABLED === "1" &&
        /^[a-z0-9][a-z0-9._:/-]*@sha256:[a-f0-9]{64}$/.test(
          process.env.ACADEMY_CPP_IMAGE || "",
        )
        ? "• Явный запрос и формат образа обнаружены. Проверьте доступность среды: node runtime/check.mjs"
        : "• Изолированный запуск по текущим переменным оболочки не настроен. См. runtime/README.md.",
    );
  }
  lines.push("• " + (await ollamaReport(process.env.ACADEMY_OLLAMA === "1")));
  lines.push(
    failures
      ? "Исправьте блокеры и повторите ./start.sh --doctor"
      : "В проверенных условиях блокеров не найдено. Для запуска: ./start.sh",
  );
  return { lines, code: failures ? 1 : 0 };
}

if (import.meta.main) {
  try {
    const { lines, code } = await doctor();
    console.log(lines.join("\n"));
    process.exitCode = code;
  } catch {
    console.error(
      "Диагностика прервана. Проверьте доступ к файлам проекта и версию Node.js.",
    );
    process.exitCode = 1;
  }
}
