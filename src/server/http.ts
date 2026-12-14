export class InputError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}
export function local(request: Request) {
  const url = new URL(request.url);
  const headers = request.headers;
  const host = headers.get('host')?.toLowerCase();
  // Next can use the bind address in request.url even when the browser uses localhost.
  // Check both addresses, but match Origin only against the browser-facing Host.
  const target = host?.match(/^(localhost|127\.0\.0\.1|\[::1\])(?::(\d+))?$/);
  if (!target || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      !['http:', 'https:'].includes(url.protocol)) {
    throw new InputError('Доступ разрешён только локально', 403);
  }
  const defaultPort = url.protocol === 'https:' ? '443' : '80';
  if ((target[2] ?? defaultPort) !== (url.port || defaultPort) ||
      (headers.has('x-forwarded-host') && headers.get('x-forwarded-host')?.toLowerCase() !== host) ||
      (headers.has('x-forwarded-proto') && headers.get('x-forwarded-proto') !== url.protocol.slice(0, -1))) {
    throw new InputError('Недопустимый адрес', 403);
  }
  const read = request.method === 'GET' || request.method === 'HEAD';
  const site = headers.get('sec-fetch-site');
  if (site !== null && site !== 'same-origin' && !(read && site === 'none')) {
    throw new InputError('Межсайтовый запрос отклонён', 403);
  }
  const origin = headers.get('origin');
  const expected = url.protocol + '//' + target[1] + (url.port ? ':' + url.port : '');
  if ((!read || origin !== null) && origin !== expected) {
    throw new InputError('Недопустимый источник запроса', 403);
  }
}
export function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new InputError('Ожидался JSON-объект');
  return value as Record<string, unknown>;
}
export async function body(request: Request, limit = 131072) {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') throw new InputError('Нужен Content-Type: application/json', 415);
  if (Number(request.headers.get('content-length')) > limit || !request.body) throw new InputError('Некорректный размер запроса', 413);
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0, data = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); throw new InputError('Запрос слишком большой', 413); }
      data += decoder.decode(value, { stream: true });
    }
    return record(JSON.parse(data + decoder.decode()));
  } catch (error) {
    if (error instanceof InputError) throw error;
    throw new InputError('Некорректный JSON');
  } finally { reader.releaseLock(); }
}
export function str(value: unknown, max: number, blank = false): string {
  if (typeof value !== 'string' || value.length > max || (!blank && !value.trim())) throw new InputError('Некорректное текстовое поле');
  return value;
}
export function identifier(value: unknown) {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]{1,120}$/.test(value)) throw new InputError('Некорректный идентификатор');
  return value;
}
export function json(value: unknown, status = 200) { return Response.json(value, { status, headers: { 'cache-control': 'no-store' } }); }
export function endpoint(handler: (request: Request) => Response | Promise<Response>) {
  return async (request: Request) => {
    try { local(request); return await handler(request); }
    catch (error) {
      if (error instanceof InputError) return json({ error: error.message }, error.status);
      return json({ error: 'Не удалось обработать запрос' }, 500);
    }
  };
}
