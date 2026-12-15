import {
  configuredImage,
  localProblem,
  runCpp,
  runDevOps,
  runtimeStatus,
} from "../src/server/runtime/runner.ts";

const args = process.argv.slice(2);
const help = [
  "Базовая проверка без запуска контейнера: node runtime/check.mjs",
  "Контрольные задания: node runtime/check.mjs --verify",
  "Для проверки настроенного образа нужны ACADEMY_CPP_IMAGE с проверенным digest и ACADEMY_RUNTIME_ENABLED=1.",
  "Проверка не настраивает систему, не устанавливает пакеты и не скачивает образы.",
].join("\n");

async function check() {
  if (args.length === 1 && args[0] === "--help") return console.log(help);
  const verify = args.length === 1 && args[0] === "--verify";
  if (args.length && !verify) throw Error(help);
  const problem = localProblem();
  if (problem) throw Error(problem);
  if (!configuredImage())
    throw Error(
      "Нет разрешения на запуск или образ не закреплён через @sha256. См. runtime/README.md.",
    );
  const status = await runtimeStatus();
  if (!status.available) throw Error(status.reason);
  console.log(
    "Проверены настройки локального rootless Podman, cgroups v2, seccomp и наличие образа.",
  );
  if (!verify)
    return console.log(
      "Контейнеры не запускались. Для контрольных заданий добавьте --verify.",
    );
  const source = [
    "#include <iostream>",
    "int main() {",
    "  int a, b;",
    "  if (!(std::cin >> a >> b)) return 1;",
    "  std::cout << a + b << '\\n';",
    "}",
  ].join("\n");
  for (const standard of ["c++17", "c++20"]) {
    const result = await runCpp(source, "19 23\n", "run", standard);
    if (!result.available) throw Error(result.reason);
    if (
      result.exitCode !== 0 ||
      result.timedOut ||
      result.outputLimited ||
      result.stdout !== "42\n"
    ) {
      throw Error(
        "Контрольное задание " +
          standard +
          " не прошло. Проверьте g++, coreutils, grep и ограничения образа. Код выхода: " +
          result.exitCode,
      );
    }
    console.log(
      standard +
        ": получено 42, выход 0, контейнер удалён. Время: " +
        result.durationMs +
        " мс.",
    );
  }
  const lab = await runDevOps(["write report", "check"]);
  if (!lab.available) throw Error(lab.reason);
  if (!lab.completed || lab.timedOut || lab.outputLimited)
    throw Error(
      "Проверка отчёта DevOps не прошла. Проверьте grep, sort и cmp в образе.",
    );
  console.log("DevOps: создан и проверен отчёт, контейнер удалён.");
  console.log(
    "Контрольные задания прошли. Это не сертификат безопасности или разрешение на публичный доступ.",
  );
}

check().catch((error) => {
  console.error("Проверка прервана:", error.message);
  process.exitCode = 1;
});
