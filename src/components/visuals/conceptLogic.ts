export type Owner = "a" | "b" | null;
export type Resource = { owner: Owner; value: number };

export function transfer(
  resource: Resource,
  op: "move" | "write" | "reset",
): Resource {
  if (resource.owner === null) return resource;
  if (op === "reset") return { ...resource, owner: null };
  if (op === "write") return { ...resource, value: resource.value + 1 };
  return { ...resource, owner: resource.owner === "a" ? "b" : "a" };
}

export function factorialTrace(n: number) {
  if (!Number.isInteger(n) || n < 0 || n > 6)
    throw new RangeError("Введите целое число от 0 до 6.");
  const stack: number[] = [];
  const steps: { stack: number[]; detail: string; value?: number }[] = [];
  for (let k = n; k >= 0; --k) {
    stack.push(k);
    steps.push({
      stack: [...stack],
      detail: k
        ? "f(" + k + ") ждёт ответа от f(" + (k - 1) + ")."
        : "База рекурсии: f(0) = 1. Новых вызовов не будет.",
    });
  }
  let value = 1;
  for (let k = 0; k <= n; ++k) {
    stack.pop();
    const before = value;
    if (k) value *= k;
    steps.push({
      stack: [...stack],
      value,
      detail:
        "f(" +
        k +
        ") возвращает " +
        (k ? k + " × " + before + " = " : "") +
        value +
        ".",
    });
  }
  return steps;
}

export type Thread = "A" | "B";
type AtomicStep = {
  count: number;
  local: Record<Thread, number | null>;
  done: Record<Thread, boolean>;
};
export const initial: AtomicStep = {
  count: 0,
  local: { A: null, B: null },
  done: { A: false, B: false },
};
export function atomicStep(
  state: AtomicStep,
  thread: Thread,
  combined: boolean,
): AtomicStep {
  if (state.done[thread]) return state;
  const read = state.local[thread];
  if (!combined && read === null)
    return { ...state, local: { ...state.local, [thread]: state.count } };
  return {
    ...state,
    count: (combined ? state.count : read!) + 1,
    done: { ...state.done, [thread]: true },
  };
}

export function growSize(weight: number) {
  // 300 CSS pixels, two equal flex-basis values, no gap, no minimum size.
  const a = 60 + ((300 - 2 * 60) * weight) / (weight + 1);
  return [a, 300 - a];
}

export function boxSize(padding: number, borderBox: boolean) {
  const edge = 2 * (padding + 4);
  return {
    content: borderBox ? 180 - edge : 180,
    outer: borderBox ? 180 : 180 + edge,
  };
}

export function routeRequest(nodes: boolean[], cursor: number) {
  for (let i = 0; i < nodes.length; i++) {
    const next = (cursor + i) % nodes.length;
    if (nodes[next]) return next;
  }
  return null;
}

export function dnsQuery(
  now: number,
  origin: string,
  cached: { target: string; until: number } | null,
) {
  if (cached && now < cached.until) return { cached, hit: true };
  return { cached: { target: origin, until: now + 60 }, hit: false };
}

export function pipeline(fault: number, step: number) {
  return ["Сборка", "Тесты", "Публикация"].map((stage, i) => ({
    stage,
    state:
      step <= i
        ? "ожидание"
        : fault >= 0 && fault < i
          ? "пропуск"
          : fault === i
            ? "ошибка"
            : "успех",
  }));
}
