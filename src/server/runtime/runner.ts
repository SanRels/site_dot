import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";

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

function processRun(args: string[], input: string, ms: number): Promise<ProcessResult> {
  return new Promise((resolve) => {
    const start = Date.now();
    const child = spawn(PODMAN, args, { ...options, stdio: ["pipe", "pipe", "pipe"] });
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

export async function runtimeStatus() {
  const image = configuredImage();
  if (!image) return { available: false as const, reason: "Запуск отключён: настройте rootless Podman и закреплённый образ C++." };
  const host = await processRun(["info", "--format", "{{.Host.Security.Rootless}} {{.Host.CgroupsVersion}} {{.Host.CgroupManager}}"], "", 1800);
  if (host.exitCode !== 0 || host.stdout.trim() !== "true v2 systemd") {
    return { available: false as const, reason: "Требуется rootless Podman с cgroups v2 и менеджером systemd." };
  }
  if ((await processRun(["image", "exists", image], "", 1800)).exitCode !== 0) {
    return { available: false as const, reason: "Закреплённый образ отсутствует в локальном хранилище Podman." };
  }
  return { available: true as const, image };
}

export async function runCpp(source: string, stdin: string, action: "compile" | "run") {
  if (busy) return { available: false as const, reason: "Среда занята. Повторите после завершения запуска." };
  busy = true;
  try {
    const status = await runtimeStatus();
    if (!status.available) return status;
    const name = "dev-academy-" + randomUUID();
    let result: ProcessResult;
    try {
      const script = [
        "set -eu",
        "IFS= read -r source; printf '%s' \"$source\" | base64 -d > /work/main.cpp",
        "cat > /work/stdin",
        "if ! timeout -k 1s 9s g++ -std=c++20 -Wall -Wextra -pedantic /work/main.cpp -o /work/program; then exit 90; fi",
        ...(action === "run" ? ["exec timeout -k 1s 3s /work/program </work/stdin"] : []),
      ].join("\n");
      result = await processRun([
        "run", "--rm", "--pull=never", "--name", name,
        "--network=none", "--pid=private", "--ipc=private", "--uts=private",
        "--cap-drop=ALL", "--security-opt=no-new-privileges",
        "--user=65534:65534", "--read-only", "--read-only-tmpfs=false",
        "--tmpfs=/work:rw,exec,nosuid,nodev,size=24m,mode=1777",
        "--tmpfs=/tmp:rw,noexec,nosuid,nodev,size=16m,mode=1777",
        "--memory=256m", "--memory-swap=256m", "--cpus=1", "--pids-limit=32",
        "--ulimit=nofile=64:64", "--ulimit=fsize=10485760:10485760",
        "--workdir=/work", "--http-proxy=false", "--log-driver=none",
        "--entrypoint=/bin/sh", "-i", status.image, "-c", script,
      ], Buffer.from(source).toString("base64") + "\n" + stdin, 15_000);
    } finally {
      await processRun(["rm", "--force", "--ignore", name], "", 2500);
    }
    const phase = result.exitCode === 90 ? "compile" : action;
    return { available: true as const, ...result, phase, timedOut: result.timedOut || result.exitCode === 124 };
  } finally { busy = false; }
}
