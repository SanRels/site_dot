"use client";
import { useEffect, useState } from "react";
import { useAcademy } from "@/components/studio/Studio";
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
}: {
  selected: string | null;
  onSelect: (id: string | null) => void;
  source: string;
  loadStarter: (source: string) => void;
  runnerReady: boolean;
}) {
  const [exerciseList, setExerciseList] = useState<Exercise[]>([]);

  const exercise = exerciseList.find((e) => e.id === selected);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const { setPrefs } = useAcademy();
  useEffect(() => {
    const c = new AbortController();
    fetch("/api/cpp-exercise", { signal: c.signal, cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) return;
        const data = (await r.json()) as { exercises: Exercise[] };
        const list =
          data.exercises?.filter(
            (e) => e.id === "sum-pair" || e.id === "count-positive",
          ) ?? [];
        setExerciseList(list);
      })
      .catch(() => {});
    return () => c.abort();
  }, []);
  if (!exerciseList.length) return null;
  async function check() {
    if (!exercise || busy) return;
    setBusy(true);
    setResult(null);
    try {
      const r = await fetch("/api/cpp-exercise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exerciseId: exercise.id, source }),
      });
      const data = (await r.json()) as Result;
      setResult(data);
      if (data.passed) await setPrefs({ ["lab_" + exercise.id]: true });
    } catch {
      setResult({ available: false, error: "Тесты недоступны." });
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={css.panel}>
      <div className={css.actions}>
        <button
          type="button"
          disabled={busy}
          aria-pressed={!selected}
          onClick={() => {
            setResult(null);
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
              setResult(null);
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
          <p>Пример ввода:</p>
          <pre>{exercise.sample.input}</pre>
          <p>Ожидаемый вывод:</p>
          <pre>{exercise.sample.output}</pre>
          <div className={css.actions}>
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
                  setResult(null);
                }
              }}
            >
              Загрузить стартовый код
            </button>
            <button
              type="button"
              disabled={!runnerReady || busy}
              onClick={() => void check()}
            >
              {busy ? "Проверяю…" : "Проверить программу"}
            </button>
          </div>
          {!runnerReady && (
            <p className={css.muted}>
              Автоматическая проверка требует настроенного изолированного
              исполнителя.
            </p>
          )}
          <div aria-live="polite">
            {result &&
              (result.available ? (
                <>
                  <p>
                    {result.passed
                      ? "Упражнение пройдено."
                      : "Решение не прошло все тесты."}{" "}
                    Пройдено: {result.passedTests ?? 0}/{result.totalTests ?? 0}
                    .
                  </p>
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
