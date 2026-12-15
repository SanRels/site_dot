"use client";
import { useEffect, useRef, useState } from "react";

// The HTTP abort signal reaches the local runner. Cleanup can finish later;
// a cancelled request is not evidence that the container has already stopped.
export function useExecution<T extends { available: boolean }>(
  endpoint: string,
) {
  const request = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<T | null>(null);
  const [notice, setNotice] = useState("");
  useEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
    },
    [],
  );
  async function execute(body: object) {
    if (request.current) return;
    const ctrl = new AbortController();
    request.current = ctrl;
    setBusy(true);
    setResult(null);
    setNotice("");
    try {
      const r = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ctrl.signal,
        body: JSON.stringify(body),
      });
      const data = await r.json();
      if (ctrl.signal.aborted) return;
      if (!r.ok || typeof data?.available !== "boolean") {
        setNotice(data?.reason || data?.error || "Исполнитель недоступен.");
        return;
      }
      setResult(data);
      return data as T;
    } catch {
      if (!ctrl.signal.aborted)
        setNotice("Изолированный исполнитель недоступен.");
    } finally {
      if (request.current === ctrl) {
        request.current = null;
        setBusy(false);
      }
    }
  }
  function clear() {
    const running = request.current;
    running?.abort();
    request.current = null;
    setBusy(false);
    setResult(null);
    setNotice(
      running ? "Отмена запрошена. Очистка среды может занять время." : "",
    );
  }
  return { execute, clear, result, busy, notice };
}
export function diagnostic(text: string) {
  if (/expected.*;/.test(text))
    return "Проверь, не пропущена ли точка с запятой в конце предыдущей строки.";
  if (/not declared|undeclared identifier/.test(text))
    return "Имя не найдено. Проверь написание, объявление, пространство имён и область видимости.";
  if (/undefined reference/.test(text))
    return "Компоновщик не нашёл определение. Проверь сигнатуру функции и наличие реализации.";
  if (/No such file|file not found/.test(text))
    return "Не найден файл. Проверь имя подключаемого заголовка и его доступность в среде.";
  if (/invalid conversion|cannot convert/.test(text))
    return "Сравни тип ожидаемого аргумента и тип переданного значения.";
  return "Начни с первого сообщения об ошибке: найди файл, строку и столбец, затем проверь предыдущую строку.";
}
