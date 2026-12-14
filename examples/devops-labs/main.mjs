// Это локальный учебный сценарий, а не оболочка: ввод выбирает лишь пункт меню.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { gunzipSync } from "node:zlib";

const events =
  [
    "09:00 INFO api ready",
    "09:01 ERROR worker timeout",
    "09:02 ERROR api retry",
    "09:03 WARN api busy",
    "09:04 ERROR worker timeout",
    "09:05 ERROR queue full",
    "09:06 INFO worker recovered",
    "09:07 ERROR api busy",
    "09:08 ERROR api timeout",
  ].join("\n") + "\n";
const initial = "id,device,value\n1,north,80\n2,south,45\n";
const changed = initial + "3,east,63\n";
const expectedHash = createHash("sha256").update(initial).digest("hex");
const goodConfig = "sample_interval_seconds=30\n";
const brokenConfig = "sample_interval_seconds=0\n";

function tasks(fs) {
  const { put, read, run, mode, git } = fs;
  return {
    logs: {
      title: "Сводка ошибок по службам",
      goal: "В service.log четыре поля: время, уровень, служба, причина. Получите частоты только ERROR в алфавитном порядке служб. Не меняйте журнал.",
      hints: [
        "Отбор строк должен предшествовать извлечению третьего поля. WARN не считается ошибкой.",
        "uniq объединяет только соседние повторы. Выберите сортировку перед подсчётом. После замены промежуточного файла повторите зависимые шаги.",
      ],
      setup() {
        put("service.log", events);
      },
      steps: [
        ["cat service.log", () => run("cat", ["service.log"])],
        [
          "cut -d ' ' -f 3 selected.log > names.txt",
          () => run("cut", ["-d", " ", "-f", "3", "selected.log"], "names.txt"),
        ],
        [
          "grep ' ERROR ' service.log > selected.log",
          () => run("grep", [" ERROR ", "service.log"], "selected.log"),
        ],
        [
          "grep ' WARN ' service.log > selected.log",
          () => run("grep", [" WARN ", "service.log"], "selected.log"),
        ],
        [
          "uniq -c names.txt > counts.txt",
          () => run("uniq", ["-c", "names.txt"], "counts.txt"),
        ],
        [
          "sort names.txt > sorted.txt",
          () => run("sort", ["names.txt"], "sorted.txt"),
        ],
        [
          "uniq -c sorted.txt > counts.txt",
          () => run("uniq", ["-c", "sorted.txt"], "counts.txt"),
        ],
        ["cat counts.txt", () => run("cat", ["counts.txt"])],
      ],
      check() {
        const counts = read("counts.txt")
          ?.trim()
          .split("\n")
          .map((line) => line.trim().replace(/\s+/g, " "))
          .join("\n");
        if (!counts) return "Нет итогового counts.txt.";
        if (read("service.log") !== events)
          return "Исходные записи изменились.";
        return counts === "3 api\n1 queue\n2 worker"
          ? null
          : "Сверьте уровень, столбец и группировку: ожидаются три службы и шесть ошибок.";
      },
    },
    modes: {
      title: "Права для настроек и отчёта",
      goal: "settings.conf должен быть доступен на чтение и запись только владельцу. Для report.txt дополнительно задайте бит чтения для группы. Сам учебный каталог остаётся закрытым. Остальным не давайте доступа. Бит исполнения нигде не нужен.",
      hints: [
        "Суммируйте права: чтение 4, запись 2, исполнение 1. Первая цифра относится к владельцу.",
        "У владельца обоих файлов 4 + 2. У группы настройки закрыты, а для отчёта нужно 4. Проверьте итог через stat.",
      ],
      setup() {
        put("settings.conf", "interval=30\n");
        put("report.txt", "status=ready\n");
        chmodSync(fs.path("settings.conf"), 0o640);
        chmodSync(fs.path("report.txt"), 0o600);
      },
      steps: [
        [
          "stat -c '%a %n' settings.conf report.txt",
          () => run("stat", ["-c", "%a %n", "settings.conf", "report.txt"]),
        ],
        [
          "chmod 400 settings.conf",
          () => run("chmod", ["400", "settings.conf"]),
        ],
        ["chmod 640 report.txt", () => run("chmod", ["640", "report.txt"])],
        [
          "chmod 600 settings.conf",
          () => run("chmod", ["600", "settings.conf"]),
        ],
        ["chmod 600 report.txt", () => run("chmod", ["600", "report.txt"])],
      ],
      check() {
        if (mode("settings.conf") !== 0o600)
          return "Сверьте права владельца и группы для settings.conf.";
        if (mode("report.txt") !== 0o640)
          return "Группа должна уметь читать отчёт, но не редактировать его.";
        return read("settings.conf") === "interval=30\n" &&
          read("report.txt") === "status=ready\n"
          ? null
          : "Содержимое файлов должно сохраниться.";
      },
    },
    backup: {
      title: "Восстановление предыдущей версии",
      goal: "Сохраните контрольную сумму и сжатую копию исходных readings.csv, затем внесите новое измерение. Восстановите старые данные отдельно в restored.csv, не затирая текущую версию.",
      hints: [
        "Сжимать и вычислять SHA-256 нужно до обновления. gzip -c оставляет исходник на месте.",
        "Сравнивайте отпечаток распакованных данных с сохранённым, а не с архивом. Если потеряли старую версию, начните заново командой reset.",
      ],
      setup() {
        put("readings.csv", initial);
        put("next.csv", changed);
      },
      steps: [
        ["cat readings.csv", () => run("cat", ["readings.csv"])],
        [
          "gzip -dc snapshot.gz > restored.csv",
          () => run("gzip", ["-dc", "snapshot.gz"], "restored.csv"),
        ],
        [
          "sha256sum readings.csv > original.sha256",
          () => run("sha256sum", ["readings.csv"], "original.sha256"),
        ],
        [
          "cp next.csv readings.csv",
          () => run("cp", ["next.csv", "readings.csv"]),
        ],
        [
          "gzip -nc readings.csv > snapshot.gz",
          () => run("gzip", ["-nc", "readings.csv"], "snapshot.gz"),
        ],
        ["cat original.sha256", () => run("cat", ["original.sha256"])],
        [
          "sha256sum restored.csv readings.csv",
          () => run("sha256sum", ["restored.csv", "readings.csv"]),
        ],
      ],
      check() {
        if (read("original.sha256")?.split(" ")[0] !== expectedHash)
          return "Нет отпечатка исходной версии до обновления.";
        if (read("readings.csv") !== changed)
          return "Исходный файл пока не перешёл на новую версию.";
        if (!existsSync(fs.path("snapshot.gz"))) return "Архив не создан.";
        try {
          if (
            gunzipSync(readFileSync(fs.path("snapshot.gz")), {
              maxOutputLength: 4096,
            }).toString() !== initial
          )
            return "Архив содержит не исходную версию.";
        } catch {
          return "Архив не читается.";
        }
        return read("restored.csv") === initial
          ? null
          : "В отдельном восстановленном файле нужны исходные два измерения.";
      },
    },
    git: {
      title: "Отмена изменения с сохранением истории",
      goal: "В отдельном учебном репозитории последнее изменение обнулило интервал. Верните 30 секунд новым коммитом. Оба исходных коммита должны остаться, рабочая копия — чистой.",
      hints: [
        "Сначала сравните HEAD с его родителем. Чистый статус сам по себе не подтверждает правильность настроек.",
        "git revert создаёт обратное изменение отдельным коммитом. Потом проверьте файл, журнал и статус.",
      ],
      setup() {
        git("init", "--quiet", "--initial-branch=main", "--template=");
        for (const [data, message] of [
          [goodConfig, "Задать интервал в 30 секунд"],
          [brokenConfig, "Изменить интервал"],
        ]) {
          put("sensor.conf", data);
          git("add", "--", "sensor.conf");
          git("commit", "--quiet", "--no-gpg-sign", "-m", message);
        }
        this.before = git("rev-parse", "HEAD").trim();
      },
      steps: [
        ["git log --oneline -4", () => git("log", "--oneline", "-4")],
        [
          "git diff HEAD~1 HEAD -- sensor.conf",
          () => git("diff", "HEAD~1", "HEAD", "--", "sensor.conf"),
        ],
        ["cat sensor.conf", () => run("cat", ["sensor.conf"])],
        ["git revert --no-edit HEAD", () => git("revert", "--no-edit", "HEAD")],
        ["git status --short", () => git("status", "--short")],
      ],
      check() {
        if (read("sensor.conf") !== goodConfig)
          return "В sensor.conf нужен интервал 30 секунд.";
        if (
          git("rev-parse", "HEAD^").trim() !== this.before ||
          git("rev-list", "--count", "HEAD").trim() !== "3"
        )
          return "Нужен ровно один новый коммит поверх двух исходных. Используйте reset для новой учебной копии.";
        return git("status", "--porcelain").trim()
          ? "Рабочая копия не чиста."
          : null;
      },
    },
  };
}

const allowed = [
  "cat",
  "cut",
  "grep",
  "sort",
  "uniq",
  "stat",
  "chmod",
  "cp",
  "gzip",
  "sha256sum",
  "git",
];
function files(dir) {
  const path = (name) => join(dir, name);
  const put = (name, content) => {
    writeFileSync(path(".pending"), content, { flag: "wx", mode: 0o600 });
    renameSync(path(".pending"), path(name));
  };
  const read = (name) =>
    existsSync(path(name)) ? readFileSync(path(name), "utf8") : null;
  const mode = (name) => lstatSync(path(name)).mode & 0o7777;
  function run(tool, args, output) {
    if (!allowed.includes(tool)) throw Error("Недоступная операция.");
    const result = spawnSync("/usr/bin/" + tool, args, {
      cwd: dir,
      shell: false,
      timeout: 4000,
      maxBuffer: 32768,
      env: {
        PATH: "/usr/bin:/bin",
        HOME: dir,
        TMPDIR: dir,
        LANG: "C",
        LC_ALL: "C",
        GIT_CONFIG_NOSYSTEM: "1",
        GIT_CONFIG_GLOBAL: "/dev/null",
        GIT_TERMINAL_PROMPT: "0",
        GIT_CEILING_DIRECTORIES: "/tmp",
        GIT_ALLOW_PROTOCOL: "",
        GIT_CONFIG_COUNT: "1",
        GIT_CONFIG_KEY_0: "core.hooksPath",
        GIT_CONFIG_VALUE_0: "/dev/null",
        GIT_AUTHOR_NAME: "Student",
        GIT_COMMITTER_NAME: "Student",
        GIT_AUTHOR_EMAIL: "student@example.invalid",
        GIT_COMMITTER_EMAIL: "student@example.invalid",
      },
    });
    if (result.error)
      throw Error(
        "Проверьте доступность /usr/bin/" + tool + " и время выполнения.",
      );
    if (result.status !== 0)
      throw Error(
        (result.stderr.toString().trim() || "Код выхода: " + result.status) +
          "\nПроверьте порядок действий и наличие входного файла.",
      );
    if (output) {
      put(output, result.stdout);
      return "Сохранено: " + output + " (" + result.stdout.length + " байт)";
    }
    return result.stdout.toString().trimEnd();
  }
  return { path, put, read, mode, run, git: (...args) => run("git", args) };
}

const available = Object.keys(tasks({}));
function start(id) {
  const dir = mkdtempSync("/tmp/dev-academy-workshop-");
  const close = () => {
    rmSync(dir, { recursive: true, force: true });
    if (existsSync(dir)) throw Error("Не удалось убрать временные файлы.");
  };
  try {
    const stat = lstatSync(dir);
    if (
      !stat.isDirectory() ||
      stat.uid !== process.getuid() ||
      (stat.mode & 0o777) !== 0o700
    )
      throw Error("Нужен закрытый временный каталог с правами 700.");
    const selected = tasks(files(dir))[id];
    selected.setup();
    return { selected, close };
  } catch (e) {
    close();
    throw e;
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (!args.length || args[0] === "--help") {
    console.log(
      "Выберите лабораторную: node examples/devops-labs/main.mjs <имя>",
    );
    const list = tasks({});
    for (const id of available) console.log(id + " · " + list[id].title);
    return;
  }
  if (process.platform !== "linux" || !process.getuid?.())
    throw Error("Используйте обычную учётную запись Linux без sudo.");
  if (args.length !== 1 || !available.includes(args[0]))
    throw Error("Выберите одно имя: " + available.join(", ") + ".");
  let session = start(args[0]);
  let hint = 0;
  function menu() {
    console.log("\n" + session.selected.title + "\n" + session.selected.goal);
    session.selected.steps.forEach(([label], i) =>
      console.log(i + 1 + ". " + label),
    );
    console.log(
      "Введите номер действия, check — проверка, hint — подсказка, menu — список, reset — начать заново, quit — выйти.",
    );
  }
  const input = createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: !!process.stdin.isTTY,
  });
  const finish = () => input.close();
  input.on("SIGINT", finish);
  process.once("SIGTERM", finish);
  process.once("SIGINT", finish);
  process.once("SIGHUP", finish);
  try {
    menu();
    input.setPrompt("> ");
    input.prompt();
    for await (const raw of input) {
      const choice = raw.trim();
      if (choice === "quit") break;
      if (choice === "reset") {
        session.close();
        session = start(args[0]);
        hint = 0;
        console.log("Создана новая учебная копия.");
        menu();
      } else if (choice === "menu") menu();
      else if (choice === "hint") {
        console.log(
          session.selected.hints[
            Math.min(hint++, session.selected.hints.length - 1)
          ],
        );
      } else if (choice === "check") {
        const why = session.selected.check();
        console.log(
          why
            ? "Пока не готово. " + why
            : "Проверка пройдена: состояние подтверждено.",
        );
      } else if (
        /^[1-9]$/.test(choice) &&
        session.selected.steps[Number(choice) - 1]
      ) {
        const [label, execute] = session.selected.steps[Number(choice) - 1];
        console.log("$ " + label);
        try {
          console.log(execute() || "Команда завершилась без вывода (код 0).");
        } catch (error) {
          console.log(error.message);
        }
      } else console.log("Нет такого пункта. Введите menu для списка.");
      input.prompt();
    }
  } finally {
    input.close();
    session.close();
  }
}
main().catch((e) => {
  console.error("Лабораторная остановлена:", e.message);
  process.exitCode = 1;
});
