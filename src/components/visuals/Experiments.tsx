"use client";
import { useState } from "react";
import styles from "./visual.module.css";

type Track = "cpp" | "frontend" | "devops";
const original = [6, 2, 4, 1, 5, 3];
const indexed = (size: number) => Array.from({ length: size }, (_, i) => i);
function Sorting() {
  const [items, setItems] = useState(original),
    [step, setStep] = useState({
      i: 0,
      end: original.length - 1,
      swaps: 0,
      tests: 0,
    });
  const [last, setLast] = useState("Ещё нет сравнений.");
  function advance() {
    if (step.end === 0) return;
    const { i, end } = step,
      a = items[i],
      b = items[i + 1],
      swap = a > b,
      next = [...items];
    if (swap) {
      next[i] = b;
      next[i + 1] = a;
    }
    const edge = i + 1 === end;
    setItems(next);
    setStep({
      i: edge ? 0 : i + 1,
      end: edge ? end - 1 : end,
      swaps: step.swaps + Number(swap),
      tests: step.tests + 1,
    });
    setLast(
      `Сравнили ${a} и ${b}: ${swap ? "обменяли местами" : "оставили на местах"}.`,
    );
  }
  function reset() {
    setItems(original);
    setStep({ i: 0, end: original.length - 1, swaps: 0, tests: 0 });
    setLast("Ещё нет сравнений.");
  }
  return (
    <>
      <h2>Пузырьковая сортировка</h2>
      <p>
        Предскажи, какие элементы поменяются местами. Затем сравни одну соседнюю
        пару.
      </p>
      <ol className={styles.bars} aria-label="Состояние массива">
        {items.map((n, i) => (
          <li
            key={i}
            style={{ "--bar": String(n) } as React.CSSProperties}
            data-active={step.end > 0 && (i === step.i || i === step.i + 1)}
            data-done={i > step.end || step.end === 0}
          >
            {n}
          </li>
        ))}
      </ol>
      <p className={styles.nextPair}>
        {step.end === 0
          ? "Все элементы на своих местах."
          : "Следующая пара: " +
            items[step.i] +
            " и " +
            items[step.i + 1] +
            "."}
      </p>
      <p role="status">
        {last} {step.end === 0 && "Массив отсортирован."} Сравнений:{" "}
        {step.tests}. Обменов: {step.swaps}.
      </p>
      <div className={styles.actions}>
        <button type="button" onClick={advance} disabled={step.end === 0}>
          Сравнить пару
        </button>
        <button type="button" onClick={reset}>
          Сбросить
        </button>
      </div>
    </>
  );
}
function Grid() {
  const [width, setWidth] = useState(560),
    [minimum, setMinimum] = useState(140);
  const count = Math.max(1, Math.floor((width + 12) / (minimum + 12)));
  return (
    <>
      <h2>Когда CSS Grid переносит карточку?</h2>
      <p>
        Поменяй ширину контейнера и минимум колонки. Промежуток 12 px тоже
        занимает место.
      </p>
      <div className={styles.inputs}>
        <label>
          Контейнер: {width} px{" "}
          <input
            type="range"
            min="220"
            max="760"
            step="10"
            value={width}
            onChange={(e) => setWidth(Number(e.currentTarget.value))}
          />
        </label>
        <label>
          Минимум: {minimum} px{" "}
          <input
            type="range"
            min="90"
            max="240"
            step="5"
            value={minimum}
            onChange={(e) => setMinimum(Number(e.currentTarget.value))}
          />
        </label>
      </div>
      <div
        className={styles.gridWindow}
        role="region"
        aria-label="Область просмотра сетки"
        tabIndex={0}
      >
        <ol
          className={styles.gridSample}
          style={{
            width,
            gridTemplateColumns: `repeat(auto-fit, minmax(${minimum}px, 1fr))`,
          }}
          aria-label="Сетка карточек"
        >
          {indexed(8).map((i) => (
            <li key={i}>Карточка {i + 1}</li>
          ))}
        </ol>
      </div>
      <p role="status">
        {minimum > width
          ? "Минимум шире контейнера. Сетка создаёт одну колонку, которая выступает на " +
            (minimum - width) +
            " px."
          : "Колонок: " +
            count +
            ". Целая часть от (" +
            width +
            " + 12) / (" +
            minimum +
            " + 12)."}
      </p>
    </>
  );
}
type Layer = "base" | "deps" | "code";
function Layers() {
  const [built, setBuilt] = useState(false),
    [changed, setChanged] = useState<Layer | null>(null),
    [result, setResult] = useState<string[]>([]);
  const layers: Layer[] = ["base", "deps", "code"],
    label = {
      base: "Базовый образ",
      deps: "Зависимости",
      code: "Код приложения",
    };
  function build() {
    const first = built ? (changed ? layers.indexOf(changed) : 3) : 0;
    setResult(
      layers.map(
        (x, i) => `${label[x]}: ${i < first ? "кэш" : "собран заново"}`,
      ),
    );
    setBuilt(true);
    setChanged(null);
  }
  return (
    <>
      <h2>Кэш слоёв образа</h2>
      <p>
        Симуляция сборки OCI-образа. Меняй один слой после первой сборки и
        проверь, какие следующие слои потеряют кэш.
      </p>
      <div className={styles.actions}>
        {layers.map((x) => (
          <button
            type="button"
            key={x}
            aria-pressed={changed === x}
            disabled={!built}
            onClick={() => setChanged(x)}
          >
            {label[x]}
          </button>
        ))}
      </div>
      <div className={styles.actions}>
        <button type="button" onClick={build}>
          {built ? "Собрать повторно" : "Собрать образ"}
        </button>
        <button
          type="button"
          disabled={!built}
          onClick={() => {
            setBuilt(false);
            setChanged(null);
            setResult([]);
          }}
        >
          Очистить кэш
        </button>
      </div>
      <ul className={styles.layers} aria-live="polite">
        {result.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      <p>
        В реальных проектах детали зависят от инструкций Dockerfile и контекста;
        здесь показана одна линейная цепочка.
      </p>
    </>
  );
}
export default function Experiments({ track }: { track: Track }) {
  return (
    <section className={styles.card} aria-label="Учебный эксперимент">
      {track === "cpp" ? (
        <Sorting />
      ) : track === "frontend" ? (
        <Grid />
      ) : (
        <Layers />
      )}
    </section>
  );
}
