"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { api, reason } from "@/components/studio/Studio";
import css from "./course.module.css";
import { Explanation, Inline } from "@/components/manuals/Notation";

type Verdict = {
  passed: boolean;
  feedback: { correct: boolean; explanation: string }[];
};

export function Checks({
  track,
  block,
  checks,
}: {
  track: string;
  block: string;
  checks: { question: string; options: string[] }[];
}) {
  const [values, setValues] = useState<number[]>([]);
  const [answer, setAnswer] = useState<Verdict>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<number[]>([]);
  const [saving, setSaving] = useState<number>();
  const filled = checks.every((_, i) => values[i] !== undefined);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!filled || busy) return;
    setError("");
    setBusy(true);
    try {
      setAnswer(
        await api<Verdict>("course-check", { track, block, choices: values }),
      );
    } catch (e) {
      setError(reason(e));
    } finally {
      setBusy(false);
    }
  }
  async function saveReview(index: number) {
    const feedback = answer?.feedback[index];
    if (!feedback?.correct || saving !== undefined || saved.includes(index))
      return;
    setSaving(index);
    setError("");
    try {
      await api("flashcards", {
        track,
        front: checks[index].question,
        back:
          checks[index].options[values[index]] + "\n\n" + feedback.explanation,
      });
      setSaved((previous) => [...previous, index]);
    } catch (e) {
      setError(reason(e));
    } finally {
      setSaving(undefined);
    }
  }
  return (
    <section
      className={css.phase}
      id="checks"
      aria-labelledby="course-check-title"
    >
      <div className={css.eyebrow}>03 · ПРОВЕРКА</div>
      <h2 id="course-check-title">Проверь понимание</h2>
      <p>
        Ответь на вопросы по этому блоку. Запись о прохождении появится только
        после верных ответов.
      </p>
      <form className={css.checks} onSubmit={submit}>
        {checks.map((check, i) => (
          <fieldset disabled={busy} key={i}>
            <legend>
              {i + 1}. <Inline text={check.question} />
            </legend>
            {check.options.map((option, j) => (
              <label key={j} className={css.choice}>
                <input
                  type="radio"
                  name={"q" + i}
                  value={j}
                  checked={values[i] === j}
                  onChange={() => {
                    setValues((old) => Object.assign([...old], { [i]: j }));
                    setAnswer(undefined);
                    setError("");
                  }}
                />
                <Inline text={option} />
              </label>
            ))}
            {answer?.feedback[i] && (
              <p
                className={css.feedback}
                data-correct={answer.feedback[i].correct}
              >
                {answer.feedback[i].correct ? "Верно. " : ""}
                <Inline text={answer.feedback[i].explanation} />
              </p>
            )}
            {answer?.feedback[i]?.correct && (
              <button
                className="btn"
                type="button"
                disabled={saving !== undefined || saved.includes(i)}
                onClick={() => void saveReview(i)}
              >
                {saved.includes(i)
                  ? "В карточках направления"
                  : "Добавить вопрос в карточки"}
              </button>
            )}
          </fieldset>
        ))}
        <div className="row">
          <button
            className="btn primary"
            type="submit"
            disabled={!filled || busy}
          >
            {busy ? "Проверяем…" : "Проверить ответы"}
          </button>
          <span role="status">
            {answer &&
              (answer.passed
                ? "Проверка пройдена и сохранена."
                : "Есть ошибки. Поправь ответы и попробуй снова.")}
          </span>
        </div>
        {error && <p role="alert">{error}</p>}
      </form>
    </section>
  );
}
export function CourseCompletion({
  track,
  blocks,
}: {
  track: string;
  blocks: { id: string; title: string; href: string }[];
}) {
  const [summary, setSummary] = useState<{
    done: number;
    next?: { title: string; href: string };
  }>();
  const [error, setError] = useState("");
  // Keeping the request in its own effect avoids loading cross-track history
  // with server-rendered, cacheable educational content.
  useCourseProgress(
    track,
    (results) => {
      const passed = new Set(
        results.filter(({ passed }) => passed).map(({ blockId }) => blockId),
      );
      setSummary({
        done: blocks.filter(({ id }) => passed.has(id)).length,
        next: blocks.find(({ id }) => !passed.has(id)),
      });
    },
    setError,
  );
  return (
    <aside className={css.completion} aria-label="Прогресс направления">
      <div className="row">
        <CheckCircle2 size={20} aria-hidden />{" "}
        <strong>
          {summary
            ? `Проверки пройдены: ${summary.done} из ${blocks.length}`
            : "Прогресс направления"}
        </strong>
      </div>
      {summary?.next && (
        <Link className="textlink" href={summary.next.href}>
          Следующий блок: {summary.next.title}
        </Link>
      )}
      {error && <small role="status">{error}</small>}
    </aside>
  );
}
function useCourseProgress(
  track: string,
  render: (data: { blockId: string; passed: boolean }[]) => void,
  fail: (message: string) => void,
) {
  const report = useRef(render);
  useEffect(() => {
    report.current = render;
  }, [render]);
  useEffect(() => {
    let current = true;
    api<{ results: { blockId: string; passed: boolean }[] }>(
      "course-check?track=" + encodeURIComponent(track),
    )
      .then(({ results }) => {
        if (current) report.current(results);
      })
      .catch((e) => {
        if (current) fail(reason(e));
      });
    return () => {
      current = false;
    };
  }, [track, fail]);
}

export function PracticeReveal({
  task,
  hints,
  criteria,
  solution,
  children,
  language,
}: {
  task: string;
  hints: string[];
  criteria: string[];
  solution: string;
  children?: React.ReactNode;
  language: string;
}) {
  const [count, steps] = useState(0);
  const [attempted, setAttempted] = useState(false);
  const [open, setOpen] = useState(false);
  return (
    <section
      className={css.phase}
      id="practice"
      aria-labelledby="course-practice-title"
    >
      <div className={css.eyebrow}>04 · САМОСТОЯТЕЛЬНО</div>
      <h2 id="course-practice-title">Примени на практике</h2>
      <Explanation text={task} language={language} />
      <h3>Как проверить результат</h3>
      <ul>
        {criteria.map((criterion, i) => (
          <li key={i}>
            <Inline text={criterion} />
          </li>
        ))}
      </ul>
      <div className={css.actions}>
        {count < hints.length && (
          <button
            className="btn"
            type="button"
            onClick={() => steps(count + 1)}
          >
            {count ? "Следующая подсказка" : "Показать подсказку"}
          </button>
        )}
        <label className={css.choice}>
          <input
            type="checkbox"
            checked={attempted}
            onChange={(e) => {
              setAttempted(e.target.checked);
              if (!e.target.checked) setOpen(false);
            }}
          />
          Я попробовал выполнить задание
        </label>
        <button
          className="btn"
          type="button"
          disabled={!attempted}
          aria-expanded={open}
          aria-controls="course-practice-solution"
          onClick={() => setOpen(!open)}
        >
          {open ? "Скрыть разбор" : "Открыть разбор"}
        </button>
      </div>
      {count > 0 && (
        <ol aria-label="Подсказки">
          {hints.slice(0, count).map((hint, i) => (
            <li key={i}>
              <Inline text={hint} />
            </li>
          ))}
        </ol>
      )}
      {children}
      <div
        id="course-practice-solution"
        hidden={!open}
        className={css.solution}
      >
        <h3>Разбор после попытки</h3>
        <Explanation text={solution} language={language} />
      </div>
      <p className={css.note}>
        Отметка о попытке открывает разбор, но не подменяет проверку кода. Сверь
        результат с критериями.
      </p>
    </section>
  );
}

export function PracticeCheck({
  track,
  block,
  prompt,
}: {
  track: string;
  block: string;
  prompt: string;
}) {
  const [answer, set] = useState(""),
    [busy, wait] = useState(false),
    [result, show] = useState("");
  async function check(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !answer.trim()) return;
    wait(true);
    show("");
    try {
      const response = await api<{ correct: boolean; explanation: string }>(
        "course-check",
        { track, block, mode: "practice", answer },
      );
      show((response.correct ? "Верно. " : "") + response.explanation);
    } catch (e) {
      show(reason(e));
    } finally {
      wait(false);
    }
  }
  return (
    <section
      className={css.phase}
      aria-labelledby="course-practice-check-title"
    >
      <h3 id="course-practice-check-title">Проверить небольшой результат</h3>
      <p>
        <Inline text={prompt} />
      </p>
      <form className="stack" onSubmit={check}>
        <label>
          Твой результат
          <textarea
            className="field"
            rows={3}
            value={answer}
            maxLength={500}
            onChange={(event) => {
              set(event.target.value);
              show("");
            }}
            disabled={busy}
          />
        </label>
        <button className="btn" type="submit" disabled={busy || !answer.trim()}>
          Сверить результат
        </button>
      </form>
      <p role="status">{result}</p>
    </section>
  );
}
