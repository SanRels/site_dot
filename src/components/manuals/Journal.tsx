"use client";
import { useState } from "react";
import Link from "next/link";
import { workHref, publicReference } from "@/content/manuals";
import { roadmapSource } from "@/content/manuals/devops";
import { cppCheckpoints } from "@/content/manuals/cpp-checkpoints";
import { webCheckpoints } from "@/content/manuals/web-checkpoints";
import { itSelfCheckpoints } from "@/content/manuals/it-self-checkpoints";
import { checkpoints } from "@/content/manuals/checkpoints";
import type { ManualWork } from "@/content/manuals/types";
import { useDraft, SaveStatus } from "../studio/Draft";
import { Inline } from "./Notation";
import css from "./manuals.module.css";

type Journal = {
  os: string;
  tools: string;
  completed: { id: string; date: string }[];
};

function valid(value: unknown) {
  const v = value as Journal | null;
  return (
    !!v &&
    typeof v.os === "string" &&
    v.os.length <= 120 &&
    typeof v.tools === "string" &&
    v.tools.length <= 500 &&
    Array.isArray(v.completed) &&
    v.completed.length <= 300 &&
    v.completed.every(
      (row) =>
        row &&
        typeof row.id === "string" &&
        /^devops-[0-9]+$/.test(row.id) &&
        typeof row.date === "string" &&
        Number.isFinite(Date.parse(row.date)),
    )
  );
}

export function useJournal() {
  return useDraft<Journal>(
    "mw_devops_journal",
    { os: "", tools: "", completed: [] },
    valid,
  );
}
type Book = ReturnType<typeof useJournal>;

export function Roadmap({ list }: { list: ManualWork[] }) {
  const book = useJournal();
  const groups = Array.from(new Set(list.map((w) => w.independent?.module)));
  const next = list.find(
    (w) => !book.value.completed.some((r) => r.id === w.id),
  );
  const source = publicReference(roadmapSource);
  return (
    <section className="panel stack">
      <h2>Дорожная карта</h2>
      <p>
        Сквозной проект «Маяк» · от страницы статуса до развёртывания в
        Kubernetes. Сохраняй учебные версии в GitFlic, а личные записи оставляй
        на своём компьютере.
      </p>
      {source && (
        <a
          className="textlink"
          href={source}
          rel="noreferrer noopener"
          target="_blank"
        >
          Основа маршрута: KodeKloud DevOps Learning Path ↗
        </a>
      )}
      <SaveStatus drafts={[book]} />
      {book.ready &&
        (next ? (
          <Link className="btn primary" href={workHref(next)}>
            Следующий шаг · {next.title}
          </Link>
        ) : (
          <p>Все занятия отмечены. Повтори диагностику и приёмку проекта.</p>
        ))}
      <p>
        Это журнал самостоятельной работы, а не университетский зачёт. Отметка
        требует результата практики, проверки знаний и твоего подтверждения.
      </p>
      <div
        className={css.scroll}
        tabIndex={0}
        role="region"
        aria-label="Дорожная карта DevOps"
      >
        <table className={css.table} aria-label="Мой прогресс по DevOps">
          <thead>
            <tr>
              <th scope="col">Занятие</th>
              <th scope="col">Практика</th>
              <th scope="col">Самооценка</th>
            </tr>
          </thead>
          {groups.map((name) => (
            <tbody key={name}>
              <tr>
                <th colSpan={3} scope="rowgroup">
                  {name}
                </th>
              </tr>
              {list
                .filter((w) => w.independent?.module === name)
                .map((w) => {
                  const row = book.value.completed.find((r) => r.id === w.id);
                  return (
                    <tr key={w.id}>
                      <th scope="row">
                        <Link
                          className="textlink"
                          href={workHref(w)}
                          prefetch={false}
                        >
                          {w.order}. {w.title}
                        </Link>
                      </th>
                      <td>{w.independent?.goal}</td>
                      <td>
                        {!book.ready
                          ? "…"
                          : row
                            ? "Усвоено · " +
                              new Date(row.date).toLocaleDateString("ru-RU")
                            : next === w
                              ? "Следующий шаг"
                              : "Впереди"}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  );
}

export function Environment({
  book,
  required,
  open,
  enter,
}: {
  book: Book;
  required: string;
  open: boolean;
  enter: (v: boolean) => void;
}) {
  function update(field: "os" | "tools", value: string) {
    enter(false);
    book.change((v) => ({ ...v, [field]: value }));
  }
  return (
    <section className="panel stack">
      <h2>Перед практикой</h2>
      <p>Что понадобится: {required}</p>
      <p>
        Уточни окружение для этого занятия. Не вводи пароли и токены. Академия
        не проверяет установленные программы автоматически.
      </p>
      <label>
        Операционная система
        <input
          type="text"
          className="field"
          placeholder="Например, Arch Linux"
          maxLength={120}
          disabled={!book.ready}
          value={book.value.os}
          onChange={(e) => update("os", e.currentTarget.value)}
        />
      </label>
      <label>
        Доступные инструменты
        <input
          type="text"
          className="field"
          placeholder="Что установлено и где будешь работать?"
          maxLength={500}
          disabled={!book.ready}
          value={book.value.tools}
          onChange={(e) => update("tools", e.currentTarget.value)}
        />
      </label>
      <SaveStatus drafts={[book]} />
      {!open && (
        <button
          className="btn primary"
          type="button"
          disabled={
            !book.ready ||
            !book.value.os.trim() ||
            !book.value.tools.trim() ||
            !!book.error
          }
          onClick={() => enter(true)}
        >
          Перейти к практике
        </button>
      )}
    </section>
  );
}

export function Knowledge({
  id,
  recorded,
  book,
  saveAttempt,
  attempts,
}: {
  id: string;
  recorded: boolean;
  book?: Book;
  saveAttempt: (option: number) => void;
  attempts: number[];
}) {
  const quiz =
    checkpoints[id] ??
    cppCheckpoints[id] ??
    webCheckpoints[id] ??
    itSelfCheckpoints[id];
  const [answer, set] = useState(-1),
    [checked, test] = useState(false);
  const passed = checked && answer === quiz?.answer;
  if (!quiz) return null;
  const completed = book?.value.completed.some((r) => r.id === id);
  return (
    <section className="panel stack">
      <h2>Проверка знаний</h2>
      <fieldset className="answers">
        <legend>
          <Inline text={quiz.question} />
        </legend>
        {quiz.options.map((o, i) => (
          <label key={o}>
            <input
              type="radio"
              name="diagnostic"
              checked={answer === i}
              onChange={() => {
                set(i);
                test(false);
              }}
            />
            <Inline text={o} />
          </label>
        ))}
      </fieldset>
      <button
        className="btn"
        type="button"
        disabled={answer < 0}
        onClick={() => {
          test(true);
          saveAttempt(answer);
        }}
      >
        Проверить ответ
      </button>
      <p aria-live="polite">
        {checked && (passed ? "Верно! " : "Пока неверно. ")}
        {checked && <Inline text={quiz.feedback} />}
      </p>
      {!!attempts.length && (
        <small>
          Попыток: {attempts.length}. Последний ответ:{" "}
          {attempts.at(-1) === quiz.answer ? "верный" : "неверный"}.
        </small>
      )}
      {!book ? (
        <p>Это проверка понимания темы. Она не оценивает решение работы.</p>
      ) : completed ? (
        <p>Занятие отмечено как усвоенное.</p>
      ) : (
        <>
          <p>
            Выполни практику, запиши наблюдаемый результат в черновик, отметь
            выполненные критерии и ответь на вопрос. Приложение проверяет только
            ответ, а не состояние твоей системы.
          </p>
          <button
            className="btn primary"
            type="button"
            disabled={!passed || !recorded || !book.ready || !!book.error}
            onClick={() => {
              const row = { id, date: new Date().toISOString() };
              book.change(
                (v) =>
                  v.completed.some((r) => r.id === id)
                    ? v
                    : { ...v, completed: [...v.completed, row] },
                true,
              );
            }}
          >
            Подтвердить усвоение
          </button>
        </>
      )}
      {book && <SaveStatus drafts={[book]} />}
    </section>
  );
}
