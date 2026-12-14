import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { accessSync, constants } from "node:fs";

const PODMAN = "/usr/bin/podman";
const MAX_OUTPUT = 48 * 1024;
const SAFE_ENV = Object.fromEntries(
  ["HOME", "XDG_RUNTIME_DIR", "USER", "LOGNAME"].flatMap((key) =>
    process.env[key] ? [[key, process.env[key]]] : [],
  ),
);
const options = { env: { ...SAFE_ENV, PATH: "/usr/bin:/bin", LANG: "C.UTF-8", NODE_ENV: "production" as const } };
let busy = false;

type ProcessResult = {
  stdout: string; stderr: string; exitCode: number | null;
  durationMs: number; timedOut: boolean; outputLimited: boolean;
};

export const cppStandards = ["c++17", "c++20"] as const;
export type CppStandard = typeof cppStandards[number];
export function validStandard(value: unknown): value is CppStandard {
  return cppStandards.some((standard) => standard === value);
}

function processRun(args: string[], input: string, ms: number, signal?: AbortSignal): Promise<ProcessResult> {
  return new Promise((resolve) => {
    const start = Date.now();
    const child = spawn(PODMAN, ["--remote=false", ...args], { ...options, stdio: ["pipe", "pipe", "pipe"] });
    const stop = () => { child.kill("SIGKILL"); };
    signal?.addEventListener("abort", stop, { once: true });
    if (signal?.aborted) stop();
    const output: Record<"stdout" | "stderr", Buffer[]> = { stdout: [], stderr: [] };
    let used = 0, timedOut = false, outputLimited = false, failed = false;
    const timeout = setTimeout(() => { timedOut = true; child.kill("SIGKILL"); }, ms);
    const capture = (key: keyof typeof output) => (chunk: Buffer) => {
      const remaining = MAX_OUTPUT - used;
      if (remaining > 0) output[key].push(chunk.subarray(0, remaining));
      used += chunk.length;
      if (used > MAX_OUTPUT) { outputLimited = true; child.kill("SIGKILL"); }
    };
    child.stdout.on("data", capture("stdout"));
    child.stderr.on("data", capture("stderr"));
    child.stdin.on("error", () => {});
    child.on("error", () => { failed = true; });
    child.on("close", (exitCode) => {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", stop);
      resolve({
        stdout: Buffer.concat(output.stdout).toString("utf8"),
        stderr: failed ? "Podman недоступен." : Buffer.concat(output.stderr).toString("utf8"),
        exitCode: failed ? null : exitCode, durationMs: Date.now() - start, timedOut, outputLimited,
      });
    });
    child.stdin.end(input);
  });
}

export function configuredImage(): string | null {
  const name = process.env.ACADEMY_CPP_IMAGE;
  return process.env.ACADEMY_RUNTIME_ENABLED === "1" &&
    name && /^[a-z0-9][a-z0-9._:/-]*@sha256:[a-f0-9]{64}$/.test(name) ? name : null;
}

// Podman --format json: host details are not returned to the browser or logged.
export function hostProblem(raw: string): string | null {
  try {
    const { host } = JSON.parse(raw);
    if (host?.os !== "linux" || host?.serviceIsRemote !== false || host?.security?.rootless !== true) {
      return "Нужен локальный rootless Podman в Linux.";
    }
    if (host?.security?.seccompEnabled !== true) return "Не подтверждена поддержка seccomp в Podman.";
    if (host.cgroupVersion !== "v2" || host.cgroupManager !== "systemd") return "Нужны cgroups v2 и менеджер systemd.";
    if (!Array.isArray(host.cgroupControllers) || !["cpu", "memory", "pids"].every(key => host.cgroupControllers.includes(key))) {
      return "Для rootless Podman нужны делегированные контроллеры cpu, memory и pids.";
    }
    return null;
  } catch {
    return "Не удалось проверить локальное окружение через podman info.";
  }
}

export function localProblem(): string | null {
  if (process.platform !== "linux" || !process.getuid?.()) return "Запускайте от обычного пользователя Linux без sudo.";
  try { accessSync(PODMAN, constants.X_OK); }
  catch { return "Не найден исполняемый /usr/bin/podman. Изолированные задания пока недоступны."; }
  return null;
}

function succeeded(result: ProcessResult) {
  return result.exitCode === 0 && !result.timedOut && !result.outputLimited;
}

export async function runtimeStatus() {
  const image = configuredImage();
  if (!image) return { available: false as const, reason: "Запуск отключён: настройте rootless Podman и закреплённый образ C++." };
  const problem = localProblem();
  if (problem) return { available: false as const, reason: problem };
  const host = await processRun(["info", "--format", "json"], "", 3500);
  if (!succeeded(host)) return { available: false as const, reason: "Не удалось получить сведения о локальном Podman. Проверьте podman info." };
  const reason = hostProblem(host.stdout);
  if (reason) return { available: false as const, reason };
  if (!succeeded(await processRun(["image", "exists", image], "", 2500))) {
    return { available: false as const, reason: "Закреплённый образ отсутствует в локальном хранилище Podman." };
  }
  return { available: true as const, image };
}

// This fixed shell prologue runs inside each new container BEFORE reading any
// student input. Require observed properties, not just accepted CLI flags.
const refused = "DEV_ACADEMY_REFUSED_POLICY";
export const isolationGuard = [
  "check_policy() {",
  '  [ "$(id -u)" = 65534 ] && [ "$(id -g)" = 65534 ] || return 1',
  "  grep -Eq '^NoNewPrivs:[[:space:]]+1$' /proc/self/status || return 1",
  "  grep -Eq '^Seccomp:[[:space:]]+2$' /proc/self/status || return 1",
  "  grep -Eq '^CapEff:[[:space:]]+0+$' /proc/self/status || return 1",
  "  grep -Eq '^[^ ]+ / [^ ]+ ro(,| )' /proc/self/mounts || return 1",
  '  [ "$(cat /sys/fs/cgroup/memory.max)" = 268435456 ] || return 1',
  '  [ "$(cat /sys/fs/cgroup/pids.max)" = 32 ] || return 1',
  '  read -r quota period </sys/fs/cgroup/cpu.max || return 1',
  '  [ "$quota" -gt 0 ] && [ "$quota" -le "$period" ] || return 1',
  "  [ -d /sys/class/net/lo ] || return 1",
  '  for ifc in /sys/class/net/*; do [ "$ifc" = /sys/class/net/lo ] || return 1; done',
  "}",
  `check_policy || { echo ${refused} >&2; exit 88; }`,
].join("\n");

async function cleanup(name: string) {
  const removal = await processRun(["rm", "--force", "--ignore", name], "", 2500);
  if (!succeeded(removal)) return false;
  const found = await processRun(["container", "exists", name], "", 1800);
  return found.exitCode === 1 && !found.timedOut && !found.outputLimited;
}

function preparationProblem(result: ProcessResult, cleaned: boolean) {
  if (!cleaned) return "Не удалось подтвердить очистку контейнера. Остановите запуски и проверьте локальный Podman.";
  if (result.exitCode === 88 && result.stderr.includes(refused)) return "Проверка ограничений контейнера не пройдена. Запуск запрещён.";
  return null;
}

function containerArgs(name: string, image: string, script: string, allowExec: boolean) {
  return [
        "run", "--rm", "--pull=never", "--name", name,
        "--image-volume=ignore", "--cgroupns=private", "--timeout=15",
        "--network=none", "--pid=private", "--ipc=private", "--uts=private",
        "--cap-drop=ALL", "--security-opt=no-new-privileges",
        "--user=65534:65534", "--read-only", "--read-only-tmpfs=false",
        `--tmpfs=/work:rw,${allowExec ? "exec" : "noexec"},nosuid,nodev,size=24m,mode=1777`,
        "--tmpfs=/tmp:rw,noexec,nosuid,nodev,size=16m,mode=1777",
        "--memory=256m", "--memory-swap=256m", "--cpus=1", "--pids-limit=32",
        "--ulimit=nofile=64:64", "--ulimit=fsize=10485760:10485760",
        "--workdir=/work", "--http-proxy=false", "--log-driver=none",
        "--entrypoint=/bin/sh", "-i", image, "-c", isolationGuard + "\n" + script,
      ];
}

const cancelled = { available: false as const, reason: "Запуск отменён." };

// GNU timeout -v пишет о посланном сигнале в собственный stderr.
// Дескрипторы 3 и 4 передают оба потока программы напрямую в исходные
// ограниченные каналы. В переменную попадают только сообщения timeout.
// Поля ниже служат диагностике, не разрешению запуска и не зачёту работы.
export const timedPhase = [
  "timed_phase() {",
  '  phase=$1; duration=$2; shift 2',
  '  rc=0',
  '  diag=$(timeout -v -k 1s "$duration" /bin/sh -c \'exec "$@" 2>&3 3>&-\' sh "$@" 2>&1 >&4 4>&-) || rc=$?',
  '  if [ "$rc" -ne 0 ]; then',
  '    cause=exit',
  '    if [ -n "$diag" ]; then',
  '      printf "%s\\n" "$diag" >&2',
  '      case "$rc" in 124|137) cause=timeout ;; esac',
  '    fi',
  '    printf "\\n%s:%s:%s\\n" "$status_tag" "$phase" "$cause" >&2',
  '    return "$rc"',
  '  fi',
  '}',
].join("\n");

export function cppStatus(
  stderr: string, tag: string, action: "compile" | "run", outerTimeout: boolean,
) {
  for (const phase of ["compile", "run"] as const) {
    for (const cause of ["timeout", "exit"]) {
      const suffix = "\n" + tag + ":" + phase + ":" + cause + "\n";
      if (stderr.endsWith(suffix)) {
        return {
          phase,
          stderr: stderr.slice(0, -suffix.length),
          timedOut: outerTimeout || cause === "timeout",
        };
      }
    }
  }
  return { phase: action, stderr, timedOut: outerTimeout };
}

export async function runCpp(source: string, stdin: string, action: "compile" | "run", standard: CppStandard = "c++20", signal?: AbortSignal) {
  if (!validStandard(standard)) return { available: false as const, reason: "Выберите C++17 или C++20." };
  if (signal?.aborted) return cancelled;
  if (busy) return { available: false as const, reason: "Среда занята. Повторите после завершения запуска." };
  busy = true;
  try {
    const status = await runtimeStatus();
    if (signal?.aborted) return cancelled;
    if (!status.available) return status;
    const name = "dev-academy-" + randomUUID();
    const tag = 'ACADEMY_STATUS_' + randomUUID();
    let result: ProcessResult;
    let cleaned = false;
    try {
      const script = [
        "set -eu",
        "status_tag=" + tag,
        timedPhase,
        "IFS= read -r source; printf '%s' \"$source\" | base64 -d > /work/main.cpp",
        "cat > /work/stdin",
        `timed_phase compile 9s g++ -std=${standard} -Wall -Wextra -pedantic /work/main.cpp -o /work/program 3>&2 4>&1`,
        ...(action === "run" ? ["timed_phase run 3s /work/program </work/stdin 3>&2 4>&1"] : []),
      ].join("\n");
      result = await processRun(containerArgs(name, status.image, script, true), Buffer.from(source).toString("base64") + "\n" + stdin, 15_000, signal);
    } finally {
      cleaned = await cleanup(name);
    }
    const reason = preparationProblem(result, cleaned);
    if (reason) return { available: false as const, reason };
    if (signal?.aborted) return cancelled;
    return { available: true as const, ...result,
      ...cppStatus(result.stderr, tag, action, result.timedOut) };
  } finally { busy = false; }
}


const commands = {
  ls: "ls -1",
  "cat service.log": "cat service.log",
  "grep ERROR service.log": "grep ' ERROR ' service.log",
  "sort incidents.txt": "sort incidents.txt",
  "write report": "grep ' ERROR ' service.log | sort > report.txt",
  "cat report.txt": "cat report.txt",
  check: "cmp -s report.txt .expected.txt && printf '%s\\n' 'Отчёт прошёл проверку.' || printf '%s\\n' 'Отчёт ещё не готов.'",
} as const;

export type LabCommand = keyof typeof commands;
export const labCommands = Object.freeze(Object.keys(commands) as LabCommand[]);

export function validLabCommands(value: unknown): value is LabCommand[] {
  return Array.isArray(value) && value.length > 0 && value.length <= 20 &&
    value.every((part) => typeof part === "string" && Object.hasOwn(commands, part));
}

export function labScript(history: readonly LabCommand[], marker: string) {
  return [
    "set -eu",
    "umask 077; export LC_ALL=C",
    "printf '%s\\n' '09:01 INFO service started' '09:03 ERROR config unavailable' '09:02 ERROR queue full' '09:04 INFO retry scheduled' > service.log",
    "printf '%s\\n' 'queue full' 'config unavailable' > incidents.txt",
    "printf '%s\\n' '09:02 ERROR queue full' '09:03 ERROR config unavailable' > .expected.txt",
    ...history.flatMap((name) => [`printf '%s\\n' '$ ${name}'`, commands[name] + " || true"]),
    ...(history.at(-1) === "check" ? [`if cmp -s report.txt .expected.txt; then printf '%s\\n' '${marker}'; fi`] : []),
  ].join("\n");
}

export async function runDevOps(history: readonly LabCommand[], signal?: AbortSignal) {
  if (signal?.aborted) return cancelled;
  if (!validLabCommands(history)) return { available: false as const, reason: "В лаборатории разрешены только перечисленные команды." };
  if (busy) return { available: false as const, reason: "Среда занята. Повторите после завершения запуска." };
  busy = true;
  try {
    const status = await runtimeStatus();
    if (signal?.aborted) return cancelled;
    if (!status.available) return status;
    const name = "dev-academy-lab-" + randomUUID();
    const marker = "ACADEMY_COMPLETED_" + randomUUID();
    let result: ProcessResult;
    let cleaned = false;
    try {
      result = await processRun(containerArgs(name, status.image, labScript(history, marker), false), "", 8_000, signal);
    } finally {
      cleaned = await cleanup(name);
    }
    const reason = preparationProblem(result, cleaned);
    if (reason) return { available: false as const, reason };
    if (signal?.aborted) return cancelled;
    const completed = result.exitCode === 0 && result.stdout.split("\n").includes(marker);
    return { available: true as const, ...result, stdout: result.stdout.split("\n").filter((line) => line !== marker).join("\n"), phase: "lab" as const, completed };
  } finally { busy = false; }
}
