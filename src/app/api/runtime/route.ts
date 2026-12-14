import { cppStandards, validStandard, labCommands, runCpp, runDevOps, runtimeStatus, validLabCommands } from "../../../server/runtime/runner";
import { local } from "../../../server/http";

export const runtime = "nodejs";
const MAX_BYTES = 192 * 1024;

function failure(reason: string, status = 400) {
  return Response.json({ available: false, reason }, { status, headers: { "cache-control": "no-store" } });
}

export async function GET(request: Request) {
  try { local(request); } catch { return failure("Среда доступна только локально.", 403); }
  const status = await runtimeStatus();
  return Response.json(status.available ? { available: true, devopsAvailable: true, standards: cppStandards, devopsCommands: labCommands } : { ...status, devopsAvailable: false, devopsReason: status.reason, standards: cppStandards, devopsCommands: labCommands }, { headers: { "cache-control": "no-store" } });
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
  try { local(request); } catch { return failure("Требуется локальный запрос с этой же страницы.", 403); }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return failure("Нужен Content-Type: application/json", 415);
  }
  let value: unknown;
  try { value = await body(request); } catch { return failure("Некорректный или слишком большой запрос."); }
  if (!value || typeof value !== "object" || Array.isArray(value)) return failure("Ожидается объект JSON.");
  const { language, source, stdin = "", action = "run", standard = "c++20" } = value as Record<string, unknown>;
  if (language === "devops") {
    const { commands } = value as Record<string, unknown>;
    if (!validLabCommands(commands)) return failure("В лаборатории разрешены только перечисленные команды (до 20).");
    const result = await runDevOps(commands, request.signal);
    return Response.json(result, { status: result.available ? 200 : 503, headers: { "cache-control": "no-store" } });
  }
  if (language !== "cpp" || typeof source !== "string" || !source.trim() || Buffer.byteLength(source) > 48 * 1024 ||
    typeof stdin !== "string" || Buffer.byteLength(stdin) > 12 * 1024 ||
    (action !== "compile" && action !== "run")) return failure("Проверьте язык, действие и размер исходного кода или ввода.");
  if (!validStandard(standard)) return failure("Выберите C++17 или C++20.");
  const result = await runCpp(source, stdin, action, standard, request.signal);
  return Response.json(result, { status: result.available ? 200 : 503, headers: { "cache-control": "no-store" } });
}
