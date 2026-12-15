"use client";
import { useRef, useState } from "react";
import {
  History,
  FileSearch,
  Lightbulb,
  RotateCcw,
  Terminal,
} from "lucide-react";
import { Environment, useRuntimeStatus } from "./Environment";
import { SaveStatus, useDraft } from "../studio/Draft";
import { useAcademy } from "@/components/studio/Studio";
import { useExecution } from "./useExecution";
import css from "./sandbox.module.css";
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
  const probe = useRuntimeStatus();
  const status = probe.status;
  const input = useRef<HTMLInputElement>(null);
  const { result, notice, busy, execute, clear } =
    useExecution<Result>("/api/runtime");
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

  const [hint, setHint] = useState(false);
  async function send(command: string) {
    if (
      !status?.devopsAvailable ||
      busy ||
      history.length >= 20 ||
      !status.devopsCommands?.includes(command)
    )
      return;
    const commands = [...history, command];
    const data = await execute({ language: "devops", commands });
    if (data?.available) {
      lab.change({ history: commands, draft: "" }, true);
      if (data.completed) await setPrefs({ lab_devops_incident: true });
    }
  }
  return (
    <section className={css.panel + " " + css.operations}>
      <div className={css.viewTitle}>
        <FileSearch size={18} aria-hidden />
        <strong>Контейнерная практика</strong>
        <span>service.log</span>
      </div>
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
        <button
          type="button"
          aria-expanded={hint}
          aria-controls="incident-hint"
          onClick={() => setHint((x) => !x)}
        >
          <Lightbulb size={16} aria-hidden />
          {hint ? "Скрыть подсказку" : "Подсказка"}
        </button>
        <button
          type="button"
          disabled={busy || !lab.ready || (!history.length && !draft)}
          onClick={() => {
            if (!confirm("Сбросить историю команд и черновик лаборатории?"))
              return;
            lab.change({ history: [], draft: "" }, true);
            clear();
          }}
        >
          <RotateCcw size={16} aria-hidden /> Сбросить лабораторию
        </button>
      </div>
      <p className={css.callout} id="incident-hint" hidden={!hint}>
        Начни с <code>ls</code>, затем попробуй{" "}
        <code>grep ERROR service.log</code>. Команда <code>write report</code>{" "}
        записывает отсортированный отчёт для <code>check</code>.
      </p>
      <Environment probe={probe} mode="devops" />
      <div className={css.output}>
        <strong className={css.outputHeader}>
          <History size={16} aria-hidden />
          История команд <span>{history.length} / 20</span>
        </strong>
        {history.length ? (
          <pre>{history.join("\n")}</pre>
        ) : (
          <p className={css.muted}>
            Команд пока нет. Здесь появятся команды, принятые исполнителем.
          </p>
        )}
        <SaveStatus drafts={[lab]} />
      </div>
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
                ref={input}
                placeholder="Выбери команду ниже"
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
              className={css.primaryAction}
              disabled={
                busy ||
                history.length >= 20 ||
                !status.devopsCommands?.includes(draft.trim())
              }
            >
              <Terminal size={16} aria-hidden /> Выполнить
            </button>
          </form>
          <p className={css.muted}>
            Выбор команды меняет только строку ввода. Для запуска нажми
            «Выполнить».
          </p>
          <div
            className={css.actions}
            role="group"
            aria-label="Разрешённые команды"
          >
            {status.devopsCommands?.map((cmd) => (
              <button
                type="button"
                key={cmd}
                disabled={busy || !lab.ready || history.length >= 20}
                onClick={() => {
                  lab.change({ history, draft: cmd });
                  input.current?.focus();
                }}
              >
                <code>{cmd}</code>
              </button>
            ))}
          </div>
          {draft.trim() && !status.devopsCommands?.includes(draft.trim()) && (
            <p role="status">
              Этой команды нет в списке. Выбери одну из разрешённых выше.
            </p>
          )}
          {history.length >= 20 && (
            <p>
              Достигнут лимит истории. Сбрось лабораторию для новой попытки.
            </p>
          )}
        </>
      )}
      {busy && (
        <button type="button" className={css.cancel} onClick={clear}>
          Запросить остановку
        </button>
      )}
      {notice && (
        <p role="alert" className={css.callout}>
          {notice}
        </p>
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
