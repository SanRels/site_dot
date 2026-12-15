"use client";
import { useEffect, useState, type RefObject } from "react";
import {
  ChevronDown,
  FileInput,
  ListChecks,
  RotateCw,
  SquareCheckBig,
} from "lucide-react";
import { useAcademy } from "@/components/studio/Studio";
import { useExecution, diagnostic } from "./useExecution";
import { cppIndex } from "@/content/cpp-index";
import css from "./sandbox.module.css";
type Exercise = {
  id: string;
  title: string;
  prompt: string;
  starter: string;
  sample: { input: string; output: string };
};
type Result = {
  available: boolean;
  passed?: boolean;
  passedTests?: number;
  totalTests?: number;
  failed?: { kind: string; diagnostic?: string };
  error?: string;
};
export default function CppLab({
  selected,
  onSelect,
  source,
  loadStarter,
  runnerReady,
  loadInput,
  sourceIssue,
  menuRef,
}: {
  loadInput: (sample: string) => void;
  sourceIssue: string;
  menuRef: RefObject<HTMLButtonElement | null>;
  selected: string | null;
  onSelect: (id: string | null) => void;
  source: string;
  loadStarter: (source: string) => void;
  runnerReady: boolean;
}) {
  const [exerciseList, setExerciseList] = useState<Exercise[]>([]);
  const [listError, setListError] = useState(false);
  const [loadAttempt, retryLoad] = useState(0);

  const exercise = exerciseList.find((e) => e.id === selected);
  const { result, notice, execute, clear, busy } =
    useExecution<Result>("/api/cpp-exercise");
  const [submitted, setSubmitted] = useState("");
  const [menu, openMenu] = useState(false);
  const { setPrefs } = useAcademy();
  useEffect(() => {
    const c = new AbortController();
    fetch("/api/cpp-exercise", { signal: c.signal, cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error("Список упражнений недоступен");
        const data = (await r.json()) as { exercises: Exercise[] };
        const list =
          data.exercises?.filter((e) =>
            cppIndex.some(({ id }) => id === e.id),
          ) ?? [];
        if (!list.length || (selected && !list.some((e) => e.id === selected)))
          throw new Error("Список упражнений не получен");
        if (!c.signal.aborted) {
          setExerciseList(list);
          setListError(false);
        }
      })
      .catch(() => {
        if (!c.signal.aborted) setListError(true);
      });
    return () => c.abort();
  }, [loadAttempt, selected]);
  function close() {
    openMenu(false);
    menuRef.current?.focus({ preventScroll: true });
  }
  if (listError || !exerciseList.length)
    return (
      <section className={css.panel + " " + css.labBrief}>
        <div className={css.actions}>
          <button
            type="button"
            ref={menuRef}
            aria-disabled={!listError}
            onClick={() => {
              if (listError) {
                setListError(false);
                retryLoad((n) => n + 1);
              }
            }}
          >
            {listError ? "Загрузить задания ещё раз" : "Загружаю задания C++…"}
          </button>
          {listError && (
            <p role="status">Не удалось загрузить список заданий C++.</p>
          )}
        </div>
      </section>
    );
  async function check() {
    if (!exercise || busy || !runnerReady || sourceIssue) return;
    setSubmitted(source);
    const data = await execute({ exerciseId: exercise.id, source });
    if (data?.passed) await setPrefs({ ["lab_" + exercise.id]: true });
  }
  const reason = (
    {
      "wrong-answer":
        "Вывод отличается от ожидаемого. Проверь граничные случаи, пробелы и порядок значений.",
      runtime:
        "Ошибка во время выполнения. Проверь границы массивов и делители.",
      compile: diagnostic(result?.failed?.diagnostic ?? ""),
      "output-limit": "Вывод превысил лимит. Проверь условие выхода из цикла.",
      timeout:
        "Превышено время проверки. Убедись, что каждый цикл завершается.",
    } as Record<string, string>
  )[result?.failed?.kind ?? ""];
  return (
    <section
      className={css.panel + " " + css.labBrief}
      onKeyDown={(e) => {
        if (menu && e.key === "Escape") {
          e.preventDefault();
          close();
        }
      }}
    >
      <div className={css.actions}>
        <button
          type="button"
          ref={menuRef}
          aria-expanded={menu}
          aria-controls="cpp-exercises"
          onClick={() => openMenu(!menu)}
        >
          <ListChecks size={17} aria-hidden />
          Задания C++ · {exerciseList.length}
          <ChevronDown size={16} aria-hidden />
        </button>
        {!menu && !selected && <span className={css.muted}>Свободный код</span>}
      </div>
      <div id="cpp-exercises" className={css.actions} hidden={!menu}>
        <button
          type="button"
          disabled={busy}
          aria-pressed={!selected}
          onClick={() => {
            clear();
            close();
            onSelect(null);
          }}
        >
          Свободный код
        </button>
        {exerciseList.map((e) => (
          <button
            type="button"
            key={e.id}
            aria-pressed={e.id === selected}
            disabled={busy}
            onClick={() => {
              clear();
              close();
              onSelect(e.id);
            }}
          >
            {e.title}
          </button>
        ))}
      </div>
      {exercise && (
        <>
          <h2>{exercise.title}</h2>
          <p>{exercise.prompt}</p>
          <div className={css.samples}>
            <div>
              Пример ввода<pre>{exercise.sample.input}</pre>
            </div>
            <div>
              Ожидаемый вывод<pre>{exercise.sample.output}</pre>
            </div>
          </div>
          <div className={css.actions}>
            <button
              type="button"
              disabled={busy}
              onClick={() => loadInput(exercise.sample.input)}
            >
              <FileInput size={16} aria-hidden /> Подставить пример ввода
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (
                  window.confirm(
                    "Заменить текущий черновик C++ стартовым кодом упражнения?",
                  )
                ) {
                  loadStarter(exercise.starter);
                  clear();
                  openMenu(false);
                }
              }}
            >
              <RotateCw size={16} aria-hidden />
              Загрузить стартовый код
            </button>
            <button
              type="button"
              disabled={!runnerReady || busy || !!sourceIssue}
              className={css.primaryAction}
              onClick={() => void check()}
            >
              <SquareCheckBig size={16} aria-hidden />
              {busy ? "Проверяю…" : "Проверить программу"}
            </button>
          </div>
          {!runnerReady && (
            <p className={css.muted}>
              Автоматическая проверка требует настроенного изолированного
              исполнителя.
            </p>
          )}
          <small>
            Автопроверка использует C++20. Для самостоятельного запуска можно
            выбрать стандарт отдельно.
          </small>
          {busy && (
            <button type="button" className={css.cancel} onClick={clear}>
              Запросить остановку проверки
            </button>
          )}
          <div aria-live="polite">
            {notice}
            {result && submitted !== source && (
              <p>Код изменился после запуска. Проверь новую версию.</p>
            )}
            {result &&
              submitted === source &&
              (result.available ? (
                <>
                  <p>
                    {result.passed
                      ? "Упражнение пройдено."
                      : "Решение не прошло все тесты."}{" "}
                    Пройдено: {result.passedTests ?? 0}/{result.totalTests ?? 0}
                    .
                  </p>
                  {reason && <p>{reason}</p>}
                  {result.failed?.diagnostic && (
                    <pre>{result.failed.diagnostic}</pre>
                  )}
                </>
              ) : (
                <p>{result.error ?? "Тесты недоступны."}</p>
              ))}
          </div>
        </>
      )}
    </section>
  );
}
