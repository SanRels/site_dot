import { runCpp, runtimeStatus } from "../../../server/runtime/runner";

export const runtime = "nodejs";
const MAX_BYTES = 192 * 1024;
const local = new Set(["127.0.0.1", "localhost", "[::1]"]);

function localRequest(request: Request, mutates: boolean) {
  try {
    const url = new URL(request.url);
    const host = request.headers.get("host");
    if (!host || !local.has(new URL("http://" + host).hostname) || !local.has(url.hostname)) return false;
    if (request.headers.get("x-forwarded-host") && request.headers.get("x-forwarded-host") !== host) return false;
    if (!mutates) return true;
    const origin = request.headers.get("origin");
    return Boolean(origin && new URL(origin).host === host && new URL(origin).protocol === url.protocol &&
      (request.headers.get("sec-fetch-site") ?? "same-origin") === "same-origin" &&
      request.headers.get("content-type")?.split(";")[0] === "application/json");
  } catch { return false; }
}

function failure(reason: string, status = 400) {
  return Response.json({ available: false, reason }, { status, headers: { "cache-control": "no-store" } });
}

export async function GET(request: Request) {
  if (!localRequest(request, false)) return failure("Среда доступна только локально.", 403);
  const status = await runtimeStatus();
  return Response.json(status.available ? { available: true } : status, { headers: { "cache-control": "no-store" } });
}

async function body(request: Request): Promise<unknown> {
  if (!request.body) throw new Error();
  const reader = request.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const value = await reader.read();
      if (value.done) break;
      size += value.value.byteLength;
      if (size > MAX_BYTES) { void reader.cancel(); throw new Error(); }
      parts.push(value.value);
    }
  } finally { reader.releaseLock(); }
  return JSON.parse(Buffer.concat(parts).toString("utf8"));
}

export async function POST(request: Request) {
  if (!localRequest(request, true)) return failure("Требуется локальный запрос с этой же страницы.", 403);
  let value: unknown;
  try { value = await body(request); } catch { return failure("Некорректный или слишком большой запрос."); }
  if (!value || typeof value !== "object" || Array.isArray(value)) return failure("Ожидается объект JSON.");
  const { language, source, stdin = "", action = "run" } = value as Record<string, unknown>;
  if (language === "devops") return failure("Реальная среда DevOps не подключена.", 503);
  if (language !== "cpp" || typeof source !== "string" || !source.trim() || Buffer.byteLength(source) > 48 * 1024 ||
    typeof stdin !== "string" || Buffer.byteLength(stdin) > 12 * 1024 ||
    (action !== "compile" && action !== "run")) return failure("Проверьте язык, действие и размер исходного кода или ввода.");
  const result = await runCpp(source, stdin, action);
  return Response.json(result, { status: result.available ? 200 : 503, headers: { "cache-control": "no-store" } });
}
