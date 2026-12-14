"use client";

import { useState, type ReactNode } from "react";
import type { CourseVisual } from "@/content/course/types";
import css from "./web-course.module.css";

type Model = Extract<CourseVisual, `web-${string}`>;
function Range({
  label,
  value,
  change,
  min,
  max,
}: {
  label: string;
  value: number;
  change: (v: number) => void;
  min: number;
  max: number;
}) {
  return (
    <label className={css.range}>
      <span>
        {label} <strong>{value} px</strong>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        aria-label={label}
        aria-valuetext={value + " пикселей"}
        onChange={(event) => change(event.currentTarget.valueAsNumber)}
      />
    </label>
  );
}

function Lab({
  title,
  challenge,
  controls,
  sample,
  status,
  code,
  reset,
}: {
  title: string;
  challenge: string;
  controls: ReactNode;
  sample: ReactNode;
  status: ReactNode;
  code: string;
  reset: () => void;
}) {
  return (
    <section className={css.lab} aria-label={title}>
      <h3>{title}</h3>
      <p>{challenge}</p>
      <div className={css.board}>
        <div className={css.inspector}>
          {controls}
          <button type="button" className={css.reset} onClick={reset}>
            Вернуть исходные значения
          </button>
        </div>
        <div
          className={css.canvas}
          role="region"
          aria-label="Результат в браузере"
          tabIndex={0}
        >
          <div className={css.stage}>{sample}</div>
        </div>
      </div>
      <p className={css.readout} role="status">
        {status}
      </p>
      <pre
        className={css.code}
        aria-label="Свойства примера на CSS"
        tabIndex={0}
      >
        <code>{code}</code>
      </pre>
    </section>
  );
}

function Box() {
  const [borderBox, changeBox] = useState(false);
  const [padding, pad] = useState(12);
  const [margin, space] = useState(0);
  const sizing = borderBox ? "border-box" : "content-box";
  const extra = (padding + 2) * 2;
  const inner = borderBox ? 200 - extra : 200;
  const outer = inner + extra;
  return (
    <Lab
      title="Что входит в ширину блока?"
      challenge="Не меняя width, переключи способ расчёта. Предскажи, что изменится при увеличении внутреннего отступа, а затем добавь внешний."
      controls={
        <>
          <div className={css.choices} role="group" aria-label="Расчёт ширины">
            <button
              type="button"
              aria-pressed={!borderBox}
              onClick={() => changeBox(false)}
            >
              content-box
            </button>
            <button
              type="button"
              aria-pressed={borderBox}
              onClick={() => changeBox(true)}
            >
              border-box
            </button>
          </div>
          <Range
            label="Внутри · padding"
            value={padding}
            min={0}
            max={40}
            change={pad}
          />
          <Range
            label="Снаружи · margin"
            value={margin}
            min={0}
            max={32}
            change={space}
          />
        </>
      }
      sample={
        <div className={css.margin} data-testid="box-extent">
          <div
            className={css.box}
            data-testid="box-border"
            style={{
              boxSizing: sizing,
              width: 200,
              padding,
              margin,
              borderWidth: 2,
            }}
          >
            <div data-testid="box-content">{inner} px</div>
          </div>
        </div>
      }
      status={
        <>
          <strong>Рамка с содержимым: {outer} px.</strong>{" "}
          {borderBox
            ? `Под текст остаётся 200 − 2 × (${padding} + 2) = ${inner} px.`
            : `К содержимому добавились два отступа и две стороны рамки: 200 + 2 × (${padding} + 2).`}{" "}
          Внешний отступ не входит в рамку. Слева и справа он добавляет ещё{" "}
          {margin * 2} px: всего {outer + margin * 2} px.
        </>
      }
      code={`.sample {\n  box-sizing: ${sizing};\n  width: 200px;\n  padding: ${padding}px;\n  border: 2px solid;\n  margin: ${margin}px;\n}`}
      reset={() => {
        changeBox(false);
        pad(12);
        space(0);
      }}
    />
  );
}

function Flex() {
  const [col, vertical] = useState(false);
  const [length, size] = useState(320);
  const [end, align] = useState(false);
  const axis = col ? "column" : "row";
  const justify = end ? "flex-end" : "flex-start";
  const wraps = length < 320;
  return (
    <Lab
      title="Где закончится ряд Flexbox?"
      challenge="Три элемента занимают по 100 px вдоль главной оси. Уменьши её с 320 до 319 px. Где окажется третий элемент после смены направления?"
      controls={
        <>
          <div
            className={css.choices}
            role="group"
            aria-label="Направление Flexbox"
          >
            <button
              type="button"
              aria-pressed={!col}
              onClick={() => vertical(false)}
            >
              Строка →
            </button>
            <button
              type="button"
              aria-pressed={col}
              onClick={() => vertical(true)}
            >
              Столбец ↓
            </button>
          </div>
          <Range
            label="Длина главной оси"
            min={210}
            max={380}
            value={length}
            change={size}
          />
          <button type="button" onClick={() => align(!end)} aria-pressed={end}>
            Прижать к концу
          </button>
        </>
      }
      sample={
        <div
          className={css.flex}
          data-testid="flex-preview"
          style={{
            flexDirection: axis,
            width: col ? 128 : length,
            height: col ? length : 128,
            justifyContent: justify,
          }}
        >
          {[1, 2, 3].map((n) => (
            <span style={{ [col ? "width" : "height"]: 50 }} key={n}>
              {n}
            </span>
          ))}
        </div>
      }
      status={
        <>
          <strong>Главная ось: {col ? "сверху вниз" : "слева направо"}.</strong>{" "}
          Нужны 3 × 100 + 2 × 10 = 320 px. Сжатие отключено.{" "}
          {wraps
            ? col
              ? "Третий элемент перешёл в следующий столбец."
              : "Третий элемент перешёл на следующую строку."
            : `Все элементы поместились, свободно ${length - 320} px.`}{" "}
          {end &&
            "justify-content переносит свободное место в начало каждой линии отдельно."}
        </>
      }
      code={`.list {\n  display: flex;\n  width: ${col ? 128 : length}px;\n  height: ${col ? length : 128}px;\n  flex-direction: ${axis};\n  flex-wrap: wrap;\n  gap: 10px;\n  justify-content: ${justify};\n  align-content: space-evenly;\n}\n.list > span { flex: 0 0 100px; ${col ? "width" : "height"}: 50px; }`}
      reset={() => {
        vertical(false);
        size(320);
        align(false);
      }}
    />
  );
}

function Grid() {
  const [width, resize] = useState(292);
  const [gap, space] = useState(12);
  const minimum = 140;
  const count = Math.floor((width + gap) / (minimum + gap));
  const next = minimum * (count + 1) + gap * count;
  return (
    <Lab
      title="Сколько колонок поместится в Grid?"
      challenge="Каждая колонка должна быть не уже 140 px. Проверь ширину 291, 292 и 444 px. Затем увеличь зазор и сравни результат."
      controls={
        <>
          <Range
            label="Ширина сетки"
            min={140}
            max={600}
            value={width}
            change={resize}
          />
          <Range
            label="Зазор · gap"
            min={0}
            max={32}
            value={gap}
            change={space}
          />
          <div
            className={css.choices}
            role="group"
            aria-label="Проверочные ширины"
          >
            {[291, 292, 444].map((w) => (
              <button
                type="button"
                key={w}
                aria-pressed={width === w}
                onClick={() => resize(w)}
              >
                {w} px
              </button>
            ))}
          </div>
        </>
      }
      sample={
        <div
          className={css.grid}
          data-testid="grid-preview"
          style={{
            width,
            gap,
            gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
          }}
        >
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <span key={n}>{n}</span>
          ))}
        </div>
      }
      status={
        <>
          <strong>Колонок: {count}.</strong> Промежутки есть только между
          соседями. При ширине {width} px остаётся{" "}
          {width - count * minimum - (count - 1) * gap} px сверх минимума:
          единица <code>1fr</code> делит этот остаток поровну. Для следующей
          колонки потребуется {count + 1} × 140 + {count} × {gap} = {next} px.
        </>
      }
      code={`.list {\n  display: grid;\n  width: ${width}px;\n  gap: ${gap}px;\n  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));\n}`}
      reset={() => {
        resize(292);
        space(12);
      }}
    />
  );
}

export function WebCourseVisual({ id }: { id: Model }) {
  if (id === "web-box") return <Box />;
  if (id === "web-flex") return <Flex />;
  if (id === "web-grid") return <Grid />;
  return null;
}
export default WebCourseVisual;
