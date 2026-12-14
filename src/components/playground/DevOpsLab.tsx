"use client";
import { useEffect, useState } from "react";
import { SaveStatus, useDraft } from "../studio/Draft";
import { useAcademy } from "@/components/studio/Studio";
import css from "./sandbox.module.css";
type Status = {
  devopsAvailable: boolean;
  devopsReason?: string;
  devopsCommands?: string[];
};
type Result = {
  available: boolean;
  stdout?: string;
  stderr?: string;
  exitCode?: number | null;
  completed?: boolean;
  reason?: string;
  timedOut?: boolean;
  outputLimited?: boolean;
};

export default function DevOpsLab() {
  const { setPrefs } = useAcademy();
  const [status, setStatus] = useState<Status | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const lab = useDraft(
    "sandbox.incident",
    { draft: "", history: [] as string[] },
    (v) => {
      const state = v as { draft: string; history: string[] } | null;
      return (
        !!state &&
        typeof state.draft === "string" &&
        state.draft.length <= 70 &&
        Array.isArray(state.history) &&
        state.history.length <= 20 &&
        state.history.every((c) => typeof c === "string" && c.length <= 70)
      );
    },
  );
  const { draft, history } = lab.value;
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/runtime", { signal: controller.signal, cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw Error();
        setStatus((await r.json()) as Status);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setStatus({
            devopsAvailable: false,
            devopsReason: "Исполнитель недоступен.",
          });
      });
    return () => controller.abort();
  }, []);
  async function send(command: string) {
    if (
      !status?.devopsAvailable ||
      busy ||
      history.length >= 20 ||
      !status.devopsCommands?.includes(command)
    )
      return;
    const commands = [...history, command];
    setBusy(true);
    try {
      const r = await fetch("/api/runtime", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: "devops", commands }),
      });
      const data = (await r.json()) as Result;
      setResult(data);
      if (data.available) {
        lab.change({ history: commands, draft: "" }, true);
        if (data.completed) await setPrefs({ lab_devops_incident: true });
      }
    } catch {
      setResult({
        available: false,
        reason: "Не удалось запустить изолированный исполнитель.",
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={css.panel}>
      <h2>Лаборатория: разбор журнала службы</h2>
      <p>
        Посмотри журнал, найди строки с ошибками и отсортируй список инцидентов.
        Подготовь отчёт, затем запусти проверку.
      </p>
      <p className={css.muted}>
        Это изолированный сценарий с разрешёнными командами, не универсальная
        оболочка. Каждая попытка повторяет историю в новом контейнере.
      </p>
      <div className={css.actions}>
        <button type="button" onClick={() => setHint((x) => !x)}>
          {hint ? "Скрыть подсказку" : "Подсказка"}
        </button>
        <button
          type="button"
          disabled={busy || !history.length}
          onClick={() => {
            lab.change({ history: [], draft: "" }, true);
            setResult(null);
          }}
        >
          Сбросить лабораторию
        </button>
      </div>
      {hint && (
        <p>
          Начни с <code>ls</code>, затем попробуй{" "}
          <code>grep ERROR service.log</code>. Команда <code>write report</code>{" "}
          записывает отсортированный отчёт для <code>check</code>.
        </p>
      )}
      <div aria-live="polite">
        {!status
          ? "Проверяю доступность…"
          : status.devopsAvailable
            ? "Исполнитель подключён."
            : status.devopsReason ||
              "Не настроен безопасный исполнитель. Команды не выполняются."}
      </div>
      <SaveStatus drafts={[lab]} />
      {history.length > 0 && <pre>{history.join("\n")}</pre>}
      {status?.devopsAvailable && (
        <>
          <form
            className={css.actions}
            onSubmit={(e) => {
              e.preventDefault();
              void send(draft.trim());
            }}
          >
            <label>
              Команда{" "}
              <input
                type="text"
                list="academy-devops-commands"
                value={draft}
                maxLength={70}
                disabled={busy || !lab.ready}
                onChange={(e) => lab.change({ history, draft: e.target.value })}
              />
            </label>
            <datalist id="academy-devops-commands">
              {status.devopsCommands?.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <button
              type="submit"
              disabled={
                busy ||
                history.length >= 20 ||
                !status.devopsCommands?.includes(draft.trim())
              }
            >
              Выполнить
            </button>
          </form>
          <p>Команды: {status.devopsCommands?.join(" · ")}</p>
          {history.length >= 20 && (
            <p>
              Достигнут лимит истории. Сбрось лабораторию для новой попытки.
            </p>
          )}
        </>
      )}
      {result && (
        <div aria-live="polite">
          {result.available ? (
            <>
              <p>
                {result.completed
                  ? "Лаборатория пройдена."
                  : `Код выхода: ${result.exitCode ?? "—"}`}
                {result.timedOut ? " · превышено время" : ""}
                {result.outputLimited ? " · вывод ограничен" : ""}
              </p>
              <pre>
                {[result.stdout, result.stderr].filter(Boolean).join("\n") ||
                  "Нет вывода."}
              </pre>
            </>
          ) : (
            <p>{result.reason ?? "Исполнитель недоступен."}</p>
          )}
        </div>
      )}
    </section>
  );
}
