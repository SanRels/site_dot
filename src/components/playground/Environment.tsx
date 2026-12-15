"use client";
import { useEffect, useState } from "react";
import { CircleCheck, ShieldOff, RefreshCw } from "lucide-react";
import css from "./sandbox.module.css";

type Status = {
  available: boolean;
  reason?: string;
  standards?: string[];
  devopsAvailable?: boolean;
  devopsReason?: string;
  devopsCommands?: string[];
};

export function useRuntimeStatus(active = true) {
  const [attempt, setAttempt] = useState(0);
  const [response, receive] = useState<{
    attempt: number;
    status: Status;
  } | null>(null);
  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort("timeout"), 15000);
    let disposed = false;
    async function read() {
      try {
        const res = await fetch("/api/runtime", {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok) throw Error();
        const data = (await res.json()) as Status;
        if (
          typeof data.available !== "boolean" ||
          typeof data.devopsAvailable !== "boolean" ||
          !Array.isArray(data.standards) ||
          !data.standards.every((k) => typeof k === "string") ||
          !Array.isArray(data.devopsCommands) ||
          !data.devopsCommands.every((k) => typeof k === "string") ||
          (data.reason != null && typeof data.reason !== "string") ||
          (data.devopsReason != null && typeof data.devopsReason !== "string")
        )
          throw Error();
        if (!disposed) receive({ attempt, status: data });
      } catch {
        const reason =
          "Не удалось проверить среду. Убедись, что локальный сервер работает.";
        if (!disposed)
          receive({
            attempt,
            status: {
              available: false,
              devopsAvailable: false,
              reason,
              devopsReason: reason,
            },
          });
      } finally {
        clearTimeout(timeout);
      }
    }
    void read();
    return () => {
      disposed = true;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [active, attempt]);
  return {
    status: active && response?.attempt === attempt ? response.status : null,
    retry: () => setAttempt((n) => n + 1),
  };
}

export function Environment({
  probe,
  mode,
}: {
  probe: ReturnType<typeof useRuntimeStatus>;
  mode: "cpp" | "devops";
}) {
  const { status, retry } = probe;
  const ready = mode === "cpp" ? status?.available : status?.devopsAvailable;
  const reason = mode === "cpp" ? status?.reason : status?.devopsReason;
  const Icon = !status ? RefreshCw : ready ? CircleCheck : ShieldOff;
  return (
    <section
      className={css.environment}
      data-ready={Boolean(ready)}
      aria-label="Состояние среды"
    >
      <Icon size={20} aria-hidden />
      <div role="status">
        <strong>
          {!status
            ? "Проверяю доступность исполнителя…"
            : ready
              ? "Изолированный исполнитель доступен."
              : mode === "cpp"
                ? "Без изолированного исполнителя запуск выключен."
                : "Выполнение команд отключено."}
        </strong>
        {status && !ready && (
          <>
            <p>{reason || "Не удалось подтвердить изоляцию."}</p>
            <p>
              {mode === "cpp"
                ? "Пока среда выключена, можно написать решение в редакторе и вручную проследить, как меняются переменные при выбранном вводе."
                : "В черновике notes.sh набросай план: как найти ошибки в журнале, упорядочить записи и проверить отчёт."}
            </p>
            <details className={css.diagnosis}>
              <summary>Как настроить и проверить среду</summary>
              <ol>
                <li>
                  В терминале Linux открой папку проекта. Проверь окружение без
                  запуска контейнера: <code>node runtime/check.mjs</code>.
                </li>
                <li>
                  Следуй инструкции в <code>runtime/README.md</code>. Нужны
                  Podman без прав администратора и проверенный локальный образ с
                  компилятором.
                </li>
                <li>
                  После настройки перезапусти академию. Нажми «Проверить среду»
                  для повторной диагностики. Эта кнопка не запускает твой код.
                </li>
              </ol>
            </details>
          </>
        )}
      </div>
      {!ready && (
        <button
          type="button"
          aria-disabled={!status}
          onClick={() => {
            if (status) retry();
          }}
        >
          <RefreshCw size={15} aria-hidden />
          Проверить среду
        </button>
      )}
    </section>
  );
}
