export type SetupState = {
  enabled: boolean;
  pinnedOff: boolean;
  installed: boolean;
  reachable: boolean | null;
  version: string | null;
  compatible: boolean | null;
};
export type Layer = {
  status: "downloading" | "verifying" | "success" | "error";
  completed?: number;
  total?: number;
  error?: string;
};

export function oldOllama(version: string | null) {
  const groups = version?.match(/^v?(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/);
  if (!groups) return false;
  const [, major, minor, patch] = groups.map(Number);
  return major === 0 && (minor < 17 || (minor === 17 && patch < 5));
}

export function layerFraction(event: Layer) {
  const { completed: n, total: d } = event;
  if (
    event.status !== "downloading" ||
    n === undefined ||
    d === undefined ||
    !Number.isSafeInteger(n) ||
    !Number.isSafeInteger(d) ||
    n < 0 ||
    d <= 0 ||
    n > d
  )
    return undefined;
  return Math.floor((n * 100) / d);
}

const incomplete =
  "Загрузка прервалась без подтверждения. Проверь подключение и список моделей.";
export async function readLayers(
  body: ReadableStream<Uint8Array>,
  onEvent: (event: Layer) => void,
) {
  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let pending = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      pending += done
        ? decoder.decode() + "\n"
        : decoder.decode(value, { stream: true });
      if (pending.length > 256 * 1024) throw Error(incomplete);
      const lines = pending.split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line) as Layer | null;
        if (
          !event ||
          !["downloading", "verifying", "success", "error"].includes(
            event.status,
          )
        )
          throw Error(incomplete);
        if (event.status === "error")
          throw Error(
            typeof event.error === "string"
              ? event.error.slice(0, 350)
              : incomplete,
          );
        onEvent(event);
        if (event.status === "success") return;
      }
      if (done) throw Error(incomplete);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
