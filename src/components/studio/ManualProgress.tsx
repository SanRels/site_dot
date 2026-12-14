"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { api } from "./Studio";
type Totals = {
  total: number;
  answered: number;
  correct: number;
  confirmed: number;
  devopsTotal: number;
};
export function ManualProgress() {
  const [snapshot, show] = useState<Totals | null | "error">(null);
  const [revision, retry] = useState(0);
  useEffect(() => {
    let current = true;
    api<Totals>("manual-progress")
      .then((data) => {
        if (current) show(data);
      })
      .catch(() => {
        if (current) show("error");
      });
    return () => {
      current = false;
    };
  }, [revision]);
  return (
    <section className="panel stack" aria-labelledby="study-progress">
      <div className="row spread">
        <h2 className="row" id="study-progress">
          <BookOpen size={22} aria-hidden />
          Программа обучения
        </h2>
        <Link href="/manuals" className="textlink">
          К работам <ArrowRight size={17} aria-hidden />
        </Link>
      </div>
      {snapshot === "error" ? (
        <div className="row" role="alert">
          Не удалось прочитать результаты программы.
          <button
            className="btn"
            type="button"
            onClick={() => {
              show(null);
              retry((n) => n + 1);
            }}
          >
            Повторить
          </button>
        </div>
      ) : !snapshot ? (
        <p role="status">Читаем результаты…</p>
      ) : (
        <>
          <div className="row spread">
            <span>
              Есть ответ:{" "}
              <strong>
                {snapshot.answered} из {snapshot.total}
              </strong>
            </span>
            <span>
              Последний ответ верный:{" "}
              <strong>
                {snapshot.correct} из {snapshot.answered}
              </strong>
            </span>
            <span>
              Подтверждено в DevOps:{" "}
              <strong>
                {snapshot.confirmed} из {snapshot.devopsTotal}
              </strong>
            </span>
          </div>
          <p>
            {!snapshot.answered
              ? "Открой работу и ответь на вопрос после практики. "
              : "Для каждой работы учитывается последний ответ. "}
            Отметки DevOps ставишь ты сам. Это не оценки вуза и не проверка
            кода.
          </p>
        </>
      )}
    </section>
  );
}
