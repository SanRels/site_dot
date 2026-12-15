"use client";
import { useState } from "react";
import styles from "./manuals.module.css";

// Small controlled models. Never evaluate learner JS or parse their HTML.
function Address() {
  const [target, set] = useState<"x" | "y" | "nullptr">("x");
  const [cells, write] = useState({ x: 7, y: 12 });
  const [action, say] = useState(
    "Выбери адрес и предскажи, какая переменная изменится.",
  );
  return (
    <>
      <h3>Куда указывает p?</h3>
      <p>
        У каждого объекта своя ячейка памяти. Запись <code>&amp;x</code> даёт
        адрес объекта, а <code>*p</code> обращается к объекту по адресу из
        указателя. Условные адреса здесь обозначены именами.
      </p>
      <fieldset className="row">
        <legend>Какое значение записать в int* p?</legend>
        {(["x", "y", "nullptr"] as const).map((name) => (
          <button
            className="btn"
            type="button"
            key={name}
            aria-pressed={name === target}
            onClick={() => {
              set(name);
              say(
                name === "nullptr"
                  ? "Указатель пуст. Разыменовывать его нельзя."
                  : "Адрес изменяет направление связи, а не значение объекта.",
              );
            }}
          >
            {name === "nullptr" ? name : "&" + name}
          </button>
        ))}
      </fieldset>
      <div className={styles.cells}>
        {(["x", "y"] as const).map((name) => (
          <code key={name} data-target={name === target}>
            {name === target ? "p → " : ""}
            {name} = {cells[name]}
          </code>
        ))}
      </div>
      <div className="row">
        <button
          className="btn primary"
          type="button"
          disabled={target === "nullptr" || cells[target] === 42}
          onClick={() => {
            if (target === "nullptr") return;
            write({ ...cells, [target]: 42 });
            say("Значение " + target + " изменилось, адрес остался прежним.");
          }}
        >
          *p = 42;
        </button>
        <button
          className="btn"
          type="button"
          onClick={() => {
            write({ x: 7, y: 12 });
            set("x");
            say("Снова p указывает на x.");
          }}
        >
          Сначала
        </button>
      </div>
      <p aria-live="polite">{action}</p>
    </>
  );
}

function Resize() {
  const [size, set] = useState(4);
  const old = [5, 1, 8, 3];
  return (
    <>
      <h3>Как растёт динамический массив</h3>
      <p>
        Размер уже выделенного массива изменить нельзя. Выдели другой массив,
        заранее заполни его нулями, скопируй столько старых значений, сколько
        поместится, и лишь затем освободи прежний блок через{" "}
        <code>delete[]</code>.
      </p>
      <label className="row">
        Новый размер: {size}
        <input
          type="range"
          min="1"
          max="7"
          value={size}
          onChange={(e) => set(Number(e.currentTarget.value))}
        />
      </label>
      <div className={styles.cells}>
        {old.map((n, i) => (
          <code key={i}>{i < size ? n : <s>{n}</s>}</code>
        ))}
      </div>
      <div className={styles.cells}>
        {Array.from({ length: size }, (_, i) => (
          <code key={i} data-target={i < old.length}>
            {old[i] ?? 0}
          </code>
        ))}
      </div>
      <p aria-live="polite">
        Скопировано: {Math.min(old.length, size)}.{" "}
        {size > old.length
          ? "Новые элементы равны нулю благодаря инициализации."
          : size < old.length
            ? "Зачёркнутые элементы не поместились."
            : "Длины совпали."}{" "}
        После освобождения старые адреса использовать нельзя.
      </p>
    </>
  );
}

export function Preparation({ resize = false }: { resize?: boolean }) {
  return (
    <details className={styles.prep}>
      <summary>
        Подготовка · {resize ? "размер массива" : "адрес и значение"}
      </summary>
      <div className="stack">{resize ? <Resize /> : <Address />}</div>
    </details>
  );
}
