import { accessSync, constants, statSync } from "node:fs";
import { request as httpRequest } from "node:http";
import { isAbsolute, join } from "node:path";
import { Readable } from "node:stream";
import { body, endpoint, InputError, json } from "./http";
import { mentorEnabled } from "./mentor-preference";

type Model = "qwen3.5:9b" | "qwen3.5:4b" | "gemma3:4b";
type Path = "/api/version" | "/api/pull";
type Transport = (
  path: Path,
  signal: AbortSignal,
  data?: { model: Model; stream: true },
) => Promise<Response>;
type Frame = {
  status: "downloading" | "verifying" | "success" | "error";
  completed?: number;
  total?: number;
  error?: string;
};

function ollamaBinary() {
  return [...(process.env.PATH ?? "").split(":"), "/usr/bin", "/usr/local/bin"]
    .filter(isAbsolute)
    .some((base) => {
      try {
        const path = join(base, "ollama");
        accessSync(path, constants.X_OK);
        return statSync(path).isFile();
      } catch {
        return false;
      }
    });
}

// Use a direct numeric loopback socket. No env proxy, DNS, auto redirects,
// shell commands, registry credentials, or user-supplied destinations.
export const connectOllama: Transport = (path, signal, data) =>
  new Promise((resolve, reject) => {
    const payload = data ? JSON.stringify(data) : "";
    const req = httpRequest(
      {
        host: "127.0.0.1",
        family: 4,
        port: 11434,
        path,
        method: data ? "POST" : "GET",
        agent: false,
        signal,
        headers: data
          ? {
              "content-type": "application/json",
              "content-length": Buffer.byteLength(payload),
            }
          : undefined,
      },
      (incoming) => {
        if (incoming.statusCode !== 200) {
          incoming.destroy();
          reject(Error("Local Ollama request failed"));
          return;
        }
        resolve(
          new Response(Readable.toWeb(incoming) as ReadableStream<Uint8Array>),
        );
      },
    );
    req.once("error", reject);
    req.end(payload || undefined);
  });

function failure(message: string) {
  if (
    /redirect|resolve|dns|proxy|network|connection|lookup|timed out|tls/i.test(
      message,
    )
  )
    return "Ollama не подтвердила доступ к каталогу моделей. Проверьте сеть, DNS и настройки VPN; не отключайте защитные проверки.";
  if (/no space|disk|quota/i.test(message))
    return "Ollama не смогла сохранить модель. Проверьте свободное место.";
  if (/memory|allocation|out of memory/i.test(message))
    return "Ollama сообщила о нехватке памяти. Закройте лишние приложения или выберите 4B.";
  return "Ollama не завершила загрузку. Проверьте версию службы и локальные журналы.";
}

const isBytes = (x: unknown): x is number =>
  typeof x === "number" && Number.isSafeInteger(x) && x >= 0;

export function qwenVersion(value: string | null) {
  if (!value) return null;
  const [major, minor, patch] = value
    .split(/[-+]/, 1)[0]
    .split(".")
    .map(Number);
  return major > 0 || minor > 17 || (minor === 17 && patch >= 5);
}

function frame(line: string): Frame {
  const data = JSON.parse(line) as {
    status?: unknown;
    error?: unknown;
    completed?: unknown;
    total?: unknown;
  };
  if (typeof data?.error === "string")
    return { status: "error", error: failure(data.error) };
  if (data?.status === "success") return { status: "success" };
  if (
    typeof data?.status === "string" &&
    /^(?:verifying|writing|removing)/i.test(data.status)
  )
    return { status: "verifying" };
  if (isBytes(data?.completed) && isBytes(data?.total) && data.total > 0) {
    return {
      status: "downloading",
      completed: Math.min(data.completed, data.total),
      total: data.total,
    };
  }
  return { status: "downloading" };
}

async function version(call: Transport, signal: AbortSignal) {
  const response = await call("/api/version", signal);
  if (!response.ok || !response.body) throw Error("No version");
  const reader = response.body.getReader();
  const decode = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let content = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 8192) throw Error("Invalid version response");
      content += decode.decode(value, { stream: true });
    }
    const value = (
      JSON.parse(content + decode.decode()) as { version?: unknown }
    )?.version;
    return typeof value === "string" &&
      /^\d{1,4}\.\d{1,4}\.\d{1,4}(?:[-+][\w.-]{1,24})?$/.test(value)
      ? value
      : null;
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

export function setupHandlers({
  transport = connectOllama,
  enabled = mentorEnabled,
  binary = ollamaBinary,
  pinned = () => process.env.ACADEMY_OLLAMA === "0",
}: {
  transport?: Transport;
  enabled?: () => boolean;
  binary?: () => boolean;
  pinned?: () => boolean;
} = {}) {
  let busy = false;
  const GET = endpoint(async (request) => {
    const info = {
      enabled: enabled(),
      pinnedOff: pinned(),
      installed: binary(),
      reachable: null as boolean | null,
      version: null as string | null,
      compatible: null as boolean | null,
    };
    if (
      !info.pinnedOff &&
      (info.enabled || new URL(request.url).searchParams.get("check") === "1")
    ) {
      try {
        info.version = await version(
          transport,
          AbortSignal.any([request.signal, AbortSignal.timeout(1800)]),
        );
        info.reachable = true;
        info.compatible = qwenVersion(info.version);
      } catch {
        info.reachable = false;
      }
    }
    return json(info);
  });
  const POST = endpoint(async (request) => {
    if (pinned() || !enabled())
      throw new InputError("Сначала включите локального наставника", 503);
    const { model, confirm } = await body(request, 1024);
    if (
      model !== "qwen3.5:9b" &&
      model !== "qwen3.5:4b" &&
      model !== "gemma3:4b"
    )
      throw new InputError(
        "Мастер устанавливает только Qwen3.5 9B, Qwen3.5 4B или Gemma 3 4B",
      );
    if (confirm !== true) throw new InputError("Подтвердите загрузку модели");
    if (busy) throw new InputError("Одна загрузка уже выполняется", 409);

    busy = true;
    const control = new AbortController();
    const signal = AbortSignal.any([
      control.signal,
      request.signal,
      AbortSignal.timeout(45 * 60 * 1000),
    ]);
    let response: Response;
    try {
      const current = await version(
        transport,
        AbortSignal.any([signal, AbortSignal.timeout(1800)]),
      );
      if (qwenVersion(current) !== true)
        throw new InputError(
          "Мастеру нужна Ollama 0.17.5 или новее. Проверьте версию службы.",
          409,
        );
      response = await transport("/api/pull", signal, { model, stream: true });
      if (!response.ok || !response.body) throw Error("Pull unavailable");
    } catch (error) {
      busy = false;
      control.abort();
      if (error instanceof InputError) throw error;
      throw new InputError(
        "Подключитесь к работающей локальной Ollama и проверьте её версию",
        503,
      );
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8", { fatal: true });
    const enc = new TextEncoder();
    let text = "";
    let completed = false;
    function finish() {
      if (completed) return;
      completed = true;
      busy = false;
      signal.removeEventListener("abort", finish);
      void reader.cancel().catch(() => undefined);
      control.abort();
    }
    signal.addEventListener("abort", finish, { once: true });
    if (signal.aborted) finish();
    const stream = new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          while (!completed) {
            const nl = text.indexOf("\n");
            if (nl >= 0) {
              const line = text.slice(0, nl).trim();
              text = text.slice(nl + 1);
              if (!line) continue;
              if (line.length > 65536) throw Error("Invalid stream frame");
              const next = frame(line);
              controller.enqueue(enc.encode(JSON.stringify(next) + "\n"));
              if (next.status === "success" || next.status === "error") {
                finish();
                controller.close();
              }
              return;
            }
            const { done, value } = await reader.read();
            if (signal.aborted || completed) break;
            if (done) {
              text += decoder.decode();
              if (text.trim()) {
                text += "\n";
                continue;
              }
              break;
            }
            text += decoder.decode(value, { stream: true });
            if (text.length > 131072) throw Error("Oversized response");
          }
          if (!signal.aborted) throw Error("Missing terminal frame");
          controller.close();
        } catch {
          if (!signal.aborted)
            controller.enqueue(
              enc.encode(
                JSON.stringify({ status: "error", error: failure("") }) + "\n",
              ),
            );
          finish();
          controller.close();
        } finally {
          // A normal progress frame is not terminal; keep the upload slot.
          if (signal.aborted) finish();
        }
      },
      cancel: finish,
    });
    return new Response(stream, {
      headers: {
        "content-type": "application/x-ndjson; charset=utf-8",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      },
    });
  });
  return { GET, POST };
}
