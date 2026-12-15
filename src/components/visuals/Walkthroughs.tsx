"use client";
import { useState } from "react";
import styles from "./visual.module.css";

const numbers = [1, 3, 7, 7, 9];
function BinarySearch() {
  const [target, set] = useState(7),
    [range, setRange] = useState([0, numbers.length]);
  const [lo, hi] = range;
  const mid = Math.floor((lo + hi) / 2);
  const done = lo === hi;
  const less = numbers[mid] < target;
  return (
    <>
      <h3>Граница на числовой оси</h3>
      <div className={styles.inputs}>
        <label>
          Порог: {target}
          <input
            type="range"
            min={0}
            max={10}
            value={target}
            onChange={(e) => {
              set(Number(e.currentTarget.value));
              setRange([0, numbers.length]);
            }}
          />
        </label>
      </div>
      <ol className={styles.nodes}>
        {numbers.map((n, i) => (
          <li key={i}>
            [{i}] {n} ·{" "}
            {i < lo
              ? "мало"
              : i >= hi
                ? i === lo
                  ? "ответ"
                  : "подходит"
                : i === mid
                  ? "сравниваем"
                  : "?"}
          </li>
        ))}
      </ol>
      <p aria-live="polite">
        {done
          ? lo === numbers.length
            ? "Достигнут конец, подходящих чисел нет."
            : "Первый подходящий индекс: " + lo + "."
          : `Осталось проверить [` +
            lo +
            ", " +
            hi +
            "). " +
            numbers[mid] +
            (less ? " < " : " ≥ ") +
            target +
            (less
              ? ". Отбросим левую часть вместе с серединой."
              : ". Оставим середину кандидатом и проверим слева.")}
      </p>
      <div className={styles.actions}>
        <button
          disabled={done}
          onClick={() => setRange(less ? [mid + 1, hi] : [lo, mid])}
        >
          Сузить диапазон
        </button>
        <button onClick={() => setRange([0, numbers.length])}>
          Начать сначала
        </button>
      </div>
    </>
  );
}

const events = [
  ["Начало обработчика", "—", "—", "—"],
  ["Записали А", "—", "—", "А"],
  ["Запланировали таймер", "—", "Г", "А"],
  ["Добавили реакцию Promise", "В", "Г", "А"],
  ["Записали Б и вышли из обработчика", "В", "Г", "АБ"],
  ["Выполнили микрозадачу", "—", "Г", "АБВ"],
  ["Выполнили задачу таймера", "—", "—", "АБВГ"],
];
function EventQueue() {
  const [step, move] = useState(0);
  const [action, microtask, timer, log] = events[step];
  return (
    <>
      <h3>Очереди одного нажатия</h3>
      <p>Пошаговая модель. Отсчёт времени таймера и отрисовка не показаны.</p>
      <div aria-live="polite">
        <ol className={styles.nodes}>
          <li>Микрозадачи: {microtask}</li>
          <li>Таймер: {timer}</li>
          <li>Журнал: {log}</li>
        </ol>
        <p>
          {step} / {events.length - 1} · {action}
        </p>
      </div>
      <div className={styles.actions}>
        <button disabled={!step} onClick={() => move(step - 1)}>
          Шаг назад
        </button>
        <button
          disabled={step === events.length - 1}
          onClick={() => move(step + 1)}
        >
          Следующий шаг
        </button>
        <button disabled={!step} onClick={() => move(0)}>
          Сначала
        </button>
      </div>
    </>
  );
}

const rights = ["Владелец", "Группа", "Остальные"];
function PermissionBits() {
  const [masks, change] = useState([7, 4, 0]);
  const actions = ["Чтение", "Запись", "Исполнение"];
  return (
    <>
      <h3>Права обычного файла</h3>
      <p>
        Модель базовых битов доступа Linux. Без специальных битов и
        дополнительных правил доступа. Меняй разрешения, не затрагивая реальную
        систему.
      </p>
      {rights.map((name, i) => (
        <fieldset key={name}>
          <legend>
            {name} · {masks[i]}
          </legend>
          <div className={styles.actions}>
            {actions.map((action, j) => {
              const bit = 4 >> j;
              return (
                <button
                  key={action}
                  aria-pressed={!!(masks[i] & bit)}
                  onClick={() =>
                    change(masks.map((m, k) => (i === k ? m ^ bit : m)))
                  }
                >
                  {masks[i] & bit ? "✓" : "–"} {action} ({bit})
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      <p aria-live="polite">
        Режим: {masks.join("")} ·{" "}
        <code>
          {masks
            .map((mask) =>
              ["r", "w", "x"]
                .map((char, j) => (mask & (4 >> j) ? char : "-"))
                .join(""),
            )
            .join("")}
        </code>
      </p>
      <div className={styles.actions}>
        <button onClick={() => change([7, 4, 0])}>Вернуть 740</button>
      </div>
    </>
  );
}

export default function Walkthrough({ lesson }: { lesson: string }) {
  const demo =
    lesson === "cpp-lower-bound" ? (
      <BinarySearch />
    ) : lesson === "web-task-queue" ? (
      <EventQueue />
    ) : lesson === "ops-permissions" ? (
      <PermissionBits />
    ) : null;
  return (
    demo && (
      <section className={styles.card} aria-label="Интерактивная модель">
        {demo}
      </section>
    )
  );
}
