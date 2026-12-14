"use client";

import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Boxes,
  ChevronDown,
  RotateCcw,
} from "lucide-react";
import {
  argumentExample,
  cleanupOrder,
  copyTrace,
  matrixExample,
  matrixRows,
  rowCountChoices,
  studyMode,
  volumeAfter,
  type Parameter,
  type RowCount,
} from "./study-model";
import css from "./study-bridge.module.css";

const lessons = {
  argument: "До указателей: копия или исходное число?",
  matrix: "Кто освободит недостроенную матрицу?",
  volume: "Сеттер: проверка до записи",
  copy: "Три объекта и четыре выделения памяти",
};

function Source({ source }: { source: string }) {
  return (
    <details className={css.source}>
      <summary>Пример для песочницы · C++17</summary>
      <pre tabIndex={0}>
        <code>{source}</code>
      </pre>
    </details>
  );
}

function Arguments() {
  const [kind, pick] = useState<Parameter>("value");
  const [guess, predict] = useState<number | null>(null);
  const form = argumentExample(kind);
  return (
    <>
      <p>
        Пусть в main хранится число x = 7. Функция add увеличивает полученное
        число на единицу. Сравни, что вернётся в main при разных способах
        передачи.
      </p>
      <fieldset className={css.choices}>
        <legend>Как передать число?</legend>
        {(["value", "reference", "pointer"] as const).map((option) => (
          <button
            type="button"
            key={option}
            aria-pressed={kind === option}
            onClick={() => {
              pick(option);
              predict(null);
            }}
          >
            {option === "value"
              ? "Копия"
              : option === "reference"
                ? "Ссылка"
                : "Указатель"}
          </button>
        ))}
      </fieldset>
      <code className={css.formula}>
        void add({form.declaration}) {"{ "}
        {form.action}
        {" }"}
      </code>
      <div className={css.diagram}>
        <div>
          <small>До вызова</small>
          <code>x = 7</code>
        </div>
        <div data-active>
          <small>Вызов</small>
          <code>{form.call}</code>
        </div>
        <div>
          <small>После вызова</small>
          <code>x = {guess === null ? "?" : form.after}</code>
        </div>
      </div>
      <fieldset className={css.choices}>
        <legend>Какое значение напечатает main?</legend>
        {[7, 8].map((n) => (
          <button
            type="button"
            key={n}
            aria-pressed={guess === n}
            onClick={() => predict(n)}
          >
            {n}
          </button>
        ))}
      </fieldset>
      <p aria-live="polite">
        {guess === null
          ? "Сначала сделай прогноз. Затем сравни варианты."
          : (guess === form.after
              ? "Верно. "
              : "Сравни с исходной переменной. ") + form.message}
      </p>
      <Source source={form.source} />
    </>
  );
}

function Matrix() {
  const [created, pick] = useState<RowCount>(2);
  const [released, release] = useState(0);
  const order = cleanupOrder(created);
  const next = order[released];
  const done = released === order.length;
  return (
    <>
      <p>
        Внешний массив rows уже создан. Он хранит адреса трёх строк по два
        числа. Выбери, сколько строк удалось выделить, и освободи блоки по
        одному. Остановка задана числом, а не реальным исчерпанием памяти.
      </p>
      <fieldset className={css.choices}>
        <legend>Успешно создано строк</legend>
        {rowCountChoices.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={created === n}
            onClick={() => {
              pick(n);
              release(0);
            }}
          >
            {n}
          </button>
        ))}
      </fieldset>
      <div className={css.diagram}>
        {Array.from({ length: matrixRows }, (_, i) => {
          const alive = i < created - released;
          const retired = i < created && !alive;
          return (
            <div key={i} data-active={alive || undefined}>
              <small>Строка {i}</small>
              <code>
                {alive ? "[ 0 | 0 ]" : retired ? "освобождена" : "не создана"}
              </code>
            </div>
          );
        })}
      </div>
      <p aria-live="polite">
        {done
          ? "Все выделенные блоки освобождены."
          : next === "rows"
            ? "Строк в памяти не осталось. Массив адресов всё ещё существует."
            : "Освобождаем только созданные строки, в обратном порядке. "}
        {!done && <> Блоков осталось: {order.length - released}.</>}
      </p>
      <div className={css.choices}>
        <button
          type="button"
          disabled={done}
          onClick={() => release((n) => Math.min(order.length, n + 1))}
        >
          {done
            ? "Готово"
            : next === "rows"
              ? "delete[] rows;"
              : "delete[] rows[" + next + "];"}{" "}
        </button>
        <button type="button" onClick={() => release(0)}>
          <RotateCcw size={15} aria-hidden />
          Сбросить
        </button>
      </div>
      <Source source={matrixExample(created)} />
    </>
  );
}

function Volume() {
  const [value, set] = useState({
    level: 40,
    accepted: true,
    requested: null as number | null,
  });
  return (
    <>
      <p>
        У учебного регулятора допустимы только целые значения от 0 до 100
        включительно. Проверь обе границы и заведомо неверный запрос.
      </p>
      <div className={css.diagram}>
        <div>
          <small>Запрос</small>
          <code>
            {value.requested === null ? "—" : "set(" + value.requested + ")"}
          </code>
        </div>
        <div>
          <small>Ответ</small>
          <code>{value.requested === null ? "—" : String(value.accepted)}</code>
        </div>
        <div data-active>
          <small>Состояние</small>
          <code>get() → {value.level}</code>
        </div>
      </div>
      <fieldset className={css.choices}>
        <legend>Какое значение передать в set?</legend>
        {[-1, 0, 40, 100, 110].map((n) => (
          <button
            type="button"
            key={n}
            aria-pressed={value.requested === n}
            onClick={() =>
              set((old) => ({ ...volumeAfter(old.level, n), requested: n }))
            }
          >
            {n}
          </button>
        ))}
      </fieldset>
      <p aria-live="polite">
        {value.requested === null
          ? "Начальное значение: 40."
          : value.accepted
            ? "Запрос принят. Теперь get() возвращает " + value.level + "."
            : "Отказ до записи. Сохранилось предыдущее значение: " +
              value.level +
              "."}
      </p>
    </>
  );
}

function Copy() {
  const [index, move] = useState(0);
  const frame = copyTrace[index];
  return (
    <>
      <p>
        Пройди по шагам пример Pair из ЛР №14. Строчные a, b, c обозначают
        объекты. Заглавные буквы обозначают разные блоки памяти, а не настоящие
        адреса.
      </p>
      <progress
        className={css.progress}
        aria-label="Шаги разбора"
        value={index + 1}
        max={copyTrace.length}
      />
      <code className={css.formula}>{frame.line}</code>
      <div className={css.diagram}>
        {frame.slots.map((slot, i) => (
          <div key={i} data-active={!!slot || undefined}>
            <small>Объект {"abc"[i]}</small>
            <code>{slot ? slot.tag + " → " + slot.value : "Нет объекта"}</code>
          </div>
        ))}
      </div>
      <small>Освобождены: {frame.released.join(" → ") || "пока нет"}</small>
      <p aria-live="polite" aria-atomic="true">
        {index + 1} из {copyTrace.length}. {frame.note}
      </p>
      <div className={css.choices}>
        <button
          type="button"
          disabled={index === 0}
          onClick={() => move((i) => Math.max(0, i - 1))}
        >
          <ArrowLeft size={16} aria-hidden />
          Назад
        </button>
        {index === copyTrace.length - 1 ? (
          <button type="button" onClick={() => move(0)}>
            <RotateCcw size={16} aria-hidden />
            Сначала
          </button>
        ) : (
          <button
            type="button"
            onClick={() => move((i) => Math.min(copyTrace.length - 1, i + 1))}
          >
            Дальше
            <ArrowRight size={16} aria-hidden />
          </button>
        )}
      </div>
      <small>
        «Назад» возвращает предыдущую схему, а не отменяет освобождение памяти в
        C++.
      </small>
    </>
  );
}

export function StudyBridge({ workId }: { workId: string }) {
  const mode = studyMode(workId);
  if (!mode) return null;
  return (
    <details className={css.root} key={workId}>
      <summary>
        <Boxes aria-hidden size={21} />
        <span>
          <small>Интерактивная модель · C++</small>
          {lessons[mode]}
        </span>
        <ChevronDown size={18} aria-hidden />
      </summary>
      <div className={css.body}>
        {mode === "argument" ? (
          <Arguments />
        ) : mode === "matrix" ? (
          <Matrix />
        ) : mode === "volume" ? (
          <Volume />
        ) : (
          <Copy />
        )}
        <small>
          Это учебная схема, не запуск программы и не оценка за работу.
        </small>
      </div>
    </details>
  );
}
