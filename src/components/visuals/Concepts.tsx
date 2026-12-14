"use client";
import { useState, type ReactNode } from "react";
import {
  atomicStep,
  boxSize,
  dnsQuery,
  factorialTrace,
  growSize,
  initial,
  pipeline,
  routeRequest,
  transfer,
  type Resource,
  type Thread,
} from "./conceptLogic";
import styles from "./concepts.module.css";

function Range({
  name,
  value,
  max,
  change,
}: {
  name: string;
  value: number;
  max: number;
  change: (n: number) => void;
}) {
  return (
    <label className={styles.range}>
      {name}: {value}
      <input
        type="range"
        min={0}
        max={max}
        value={value}
        onChange={(e) => change(e.currentTarget.valueAsNumber)}
      />
    </label>
  );
}

function Strip({ children }: { children: ReactNode }) {
  return <div className={styles.strip}>{children}</div>;
}

function Ownership() {
  const start: Resource = { owner: "a", value: 7 };
  const [resource, setResource] = useState<Resource>(start);
  const { owner, value } = resource;
  const recipient = owner === "a" ? "b" : "a";
  return (
    <>
      <p>
        Один объект, два умных указателя. Создание:{" "}
        <code>auto a = std::make_unique&lt;int&gt;(7);</code> Указатель b пока
        пуст. Как изменить значение через b?
      </p>
      <Strip>
        {["a", "b"].map((key) => (
          <span key={key} data-active={owner === key}>
            {key} → {owner === key ? "объект" : "nullptr"}
          </span>
        ))}
      </Strip>
      <p role="status">
        {owner
          ? "Объект жив: *" +
            owner +
            " = " +
            value +
            ". Перемещение передаст владение, не копируя число."
          : "Объект уничтожен. Пустой указатель нельзя разыменовывать."}
      </p>
      <div>
        {owner && (
          <>
            <button onClick={() => setResource(transfer(resource, "move"))}>
              {recipient} = std::move({owner})
            </button>
            <button onClick={() => setResource(transfer(resource, "write"))}>
              ++*{owner}
            </button>
            <button onClick={() => setResource(transfer(resource, "reset"))}>
              {owner}.reset()
            </button>
          </>
        )}
        <button onClick={() => setResource(start)}>Создать заново</button>
      </div>
    </>
  );
}

function Recursion() {
  const [n, setN] = useState(3),
    [step, setStep] = useState(0);
  const trace = factorialTrace(n);
  const current = trace[step];
  return (
    <>
      <p>
        Факториал: f(n) = n × f(n − 1), f(0) = 1. Где сохраняется n до возврата
        из вложенного вызова? В модели самый новый кадр стека справа.
      </p>
      <Range
        name="Аргумент n"
        value={n}
        max={6}
        change={(k) => {
          setN(k);
          setStep(0);
        }}
      />
      <Strip>
        {current.stack.length ? (
          current.stack.map((k, i) => (
            <span key={k} data-active={i === current.stack.length - 1}>
              f({k})
            </span>
          ))
        ) : (
          <span>Стек пуст</span>
        )}
      </Strip>
      <p role="status">{current.detail}</p>
      <button disabled={!step} onClick={() => setStep(step - 1)}>
        Шаг назад
      </button>
      <button
        disabled={step === trace.length - 1}
        onClick={() => setStep(step + 1)}
      >
        Шаг вперёд
      </button>
      <button onClick={() => setStep(0)}>К вызову</button>
    </>
  );
}

function Atomics() {
  const [state, setState] = useState(initial),
    [combined, setCombined] = useState(false);
  const threads: Thread[] = ["A", "B"];
  return (
    <>
      <p>
        Два потока увеличивают общий <code>std::atomic&lt;int&gt;</code> с нуля.
        Сначала выполни шаги A → B → A → B. Затем повтори с одной операцией на
        поток. Почему итог изменился?
      </p>
      <label>
        <input
          type="checkbox"
          checked={combined}
          onChange={(e) => {
            setCombined(e.currentTarget.checked);
            setState(initial);
          }}
        />{" "}
        Заменить load и store на fetch_add
      </label>
      <Strip>
        {threads.map((t) => (
          <span key={t} data-active={!state.done[t]}>
            {t}:{" "}
            {state.done[t]
              ? "готов"
              : state.local[t] === null
                ? "ждёт"
                : "прочитал " + state.local[t]}
          </span>
        ))}
      </Strip>
      <p role="status">
        Счётчик: {state.count}.{" "}
        {state.done.A && state.done.B
          ? state.count === 2
            ? "Оба прибавления учтены."
            : "Потеряно обновление: оба потока прочитали 0 и записали 1. По отдельности чтение и запись атомарны, но не вся пара."
          : "Выбери, какой поток выполнит следующую операцию."}
      </p>
      {threads.map((t) => (
        <button
          key={t}
          disabled={state.done[t]}
          onClick={() => setState(atomicStep(state, t, combined))}
        >
          {t}:{" "}
          {combined
            ? "fetch_add(1)"
            : state.local[t] === null
              ? "load()"
              : "store(" + (Number(state.local[t]) + 1) + ")"}
        </button>
      ))}
      <button onClick={() => setState(initial)}>Повторить</button>
    </>
  );
}

function Flex() {
  const [weight, setWeight] = useState(2);
  const [a, b] = growSize(weight);
  return (
    <>
      <p>
        Браузер распределяет 180 свободных пикселей между двумя блоками с базой
        60 px. Вес второго блока всегда 1. Проверь, станет ли первый вдвое шире
        при весе 2.
      </p>
      <Range
        name="flex-grow первого блока"
        value={weight}
        max={5}
        change={setWeight}
      />
      <div className={styles.overflow}>
        <div className={styles.flex}>
          <span style={{ flexGrow: weight }}>A</span>
          <span>Б</span>
        </div>
      </div>
      <p role="status">
        A: 60 + 180 × {weight} / {weight + 1} = {a.toFixed(1)} px. Б:{" "}
        {b.toFixed(1)} px. В пропорции делится остаток, не вся ширина.
      </p>
    </>
  );
}

function Box() {
  const [padding, setPadding] = useState(16),
    [borderBox, setBorderBox] = useState(false);
  const size = boxSize(padding, borderBox);
  return (
    <>
      <p>
        Ширина по CSS равна 180 px, толщина рамки 4 px. Графитовый прямоугольник
        — содержимое, голубая полоса — внутренний отступ, светлый контур —
        рамка.
      </p>
      <Range
        name="Внутренний отступ, px"
        value={padding}
        max={48}
        change={setPadding}
      />
      <label>
        <input
          type="checkbox"
          checked={borderBox}
          onChange={(e) => setBorderBox(e.currentTarget.checked)}
        />{" "}
        box-sizing: border-box
      </label>
      <div className={styles.overflow}>
        <div
          className={styles.box}
          style={{
            padding,
            boxSizing: borderBox ? "border-box" : "content-box",
          }}
        >
          <span>{size.content} px</span>
        </div>
      </div>
      <p role="status">
        Итого: {size.content} + 2 × ({padding} + 4) = {size.outer} px.{" "}
        {borderBox
          ? "Отступы и рамка входят в 180 px."
          : "Отступы и рамка добавлены к ширине содержимого."}
      </p>
    </>
  );
}

function Events() {
  const [stop, setStop] = useState(false),
    [trace, setTrace] = useState<string[]>([]);
  return (
    <>
      <p>
        Нажми вложенную кнопку. Сначала родитель наблюдает за событием на этапе
        захвата, затем срабатывает кнопка. Можно ли убрать запись о захвате,
        остановив всплытие?
      </p>
      <label>
        <input
          type="checkbox"
          checked={stop}
          onChange={(e) => {
            setStop(e.currentTarget.checked);
            setTrace([]);
          }}
        />{" "}
        stopPropagation() на кнопке
      </label>
      <div
        className={styles.event}
        onClickCapture={(e) => {
          if (e.target !== e.currentTarget) setTrace(["Родитель: захват"]);
        }}
        onClick={(e) => {
          if (e.target !== e.currentTarget)
            setTrace((previous) => [...previous, "Родитель: всплытие"]);
        }}
      >
        Родитель{" "}
        <button
          onClick={(e) => {
            if (stop) e.stopPropagation();
            setTrace((previous) => [...previous, "Кнопка: цель"]);
          }}
        >
          Событие click
        </button>
      </div>
      <p role="status">
        {trace.length ? trace.join(" → ") : "Ожидаем нажатия."}
      </p>
    </>
  );
}

function Dns() {
  const current = "192.0.2.1",
    updated = "192.0.2.2";
  const [now, setNow] = useState(0),
    [origin, setOrigin] = useState(current),
    [last, setLast] = useState<ReturnType<typeof dnsQuery> | null>(null);
  const ttl = last ? Math.max(last.cached.until - now, 0) : 0;
  return (
    <>
      <p>
        Модель одного DNS-кэша для имени app.test. Срок жизни записи (TTL) — 60
        секунд. Запроси адрес, поменяй его у источника и запроси снова до и
        после истечения срока.
      </p>
      <Strip>
        <span>t = {now} с</span>
        <span>Источник: {origin}</span>
        <span data-active={!!ttl}>
          Кэш: {last && ttl ? last.cached.target + " · " + ttl + " с" : "пуст"}
        </span>
      </Strip>
      <p role="status">
        {last
          ? "Последний ответ: " +
            last.cached.target +
            (last.hit ? " из кэша." : " от источника.")
          : "Запросов ещё не было."}{" "}
        Здесь нет сетевых обращений.
      </p>
      <button
        onClick={() => setLast(dnsQuery(now, origin, last?.cached ?? null))}
      >
        Запросить адрес
      </button>
      <button onClick={() => setOrigin(origin === current ? updated : current)}>
        Изменить источник
      </button>
      <button onClick={() => setNow(now + 30)}>+30 секунд</button>
      <button
        onClick={() => {
          setLast(null);
          setOrigin(current);
          setNow(0);
        }}
      >
        Заново
      </button>
    </>
  );
}

function Balancer() {
  const [nodes, setNodes] = useState([true, true, true]),
    [counts, setCounts] = useState([0, 0, 0]),
    [cursor, setCursor] = useState(0),
    [message, setMessage] = useState("");
  function route() {
    const next = routeRequest(nodes, cursor);
    if (next === null) {
      setMessage("503: ни одного доступного узла.");
      return;
    }
    setCursor((next + 1) % nodes.length);
    setCounts(counts.map((n, i) => n + Number(i === next)));
    setMessage("Запрос получил узел " + (next + 1) + ".");
  }
  return (
    <>
      <p>
        Круговой алгоритм (round robin) в модели выбирает следующий здоровый
        узел. Отключи второй узел и предскажи, как распределятся шесть запросов.
      </p>
      <Strip>
        {nodes.map((ok, i) => (
          <span key={i} data-active={ok}>
            <label>
              <input
                type="checkbox"
                checked={ok}
                onChange={() =>
                  setNodes(nodes.map((n, j) => (i === j ? !n : n)))
                }
              />{" "}
              Узел {i + 1}
            </label>
            Получено: {counts[i]}
          </span>
        ))}
      </Strip>
      <p role="status">{message || "Отправь первый учебный запрос."}</p>
      <button onClick={route}>Отправить запрос</button>
      <button
        onClick={() => {
          setCursor(0);
          setCounts([0, 0, 0]);
          setMessage("");
        }}
      >
        Обнулить счётчики
      </button>
    </>
  );
}

function Pipeline() {
  const [step, setStep] = useState(0),
    [fault, setFault] = useState(1);
  return (
    <>
      <p>
        Этапы учебного конвейера идут строго по порядку. Выбери условие и
        проверь, выполнится ли публикация при неудачном тесте. Ничего не
        отправляется за пределы урока.
      </p>
      {["Все проверки пройдут", "Ошибка сборки", "Ошибка тестов"].map(
        (item, i) => (
          <button
            key={item}
            aria-pressed={i === fault + 1}
            onClick={() => {
              setStep(0);
              setFault(i - 1);
            }}
          >
            {item}
          </button>
        ),
      )}
      <Strip>
        {pipeline(fault, step).map(({ stage, state }) => (
          <span key={stage} data-active={state === "успех"}>
            {stage}: {state}
          </span>
        ))}
      </Strip>
      <p role="status">
        {step < 3
          ? "Обработано этапов: " + step + " из 3."
          : fault < 0
            ? "Публикация разрешена."
            : "Публикация остановлена: найдена ошибка."}
      </p>
      <button disabled={step >= 3} onClick={() => setStep(step + 1)}>
        Следующий этап
      </button>
      <button onClick={() => setStep(0)}>Перезапустить</button>
    </>
  );
}

const topics = {
  cpp: [
    ["Владение: std::unique_ptr", Ownership],
    ["Стек вызовов и факториал", Recursion],
    ["Потерянное обновление в двух потоках", Atomics],
  ],
  frontend: [
    ["Flexbox: свободное место", Flex],
    ["Блочная модель: где граница?", Box],
    ["Захват и всплытие события", Events],
  ],
  devops: [
    ["DNS: когда обновится адрес?", Dns],
    ["Балансировка запросов", Balancer],
    ["Конвейер CI/CD", Pipeline],
  ],
} as const;

export default function Concepts({ track }: { track: keyof typeof topics }) {
  return (
    <section className={styles.panel} aria-label="Разбор механики">
      <h2>Разбор механики</h2>
      <p>Выбери тему и проверь свою гипотезу. Модели не влияют на зачёт.</p>
      {topics[track].map(([title, View]) => (
        <details key={title}>
          <summary>{title}</summary>
          <div className={styles.view}>
            <View />
          </div>
        </details>
      ))}
    </section>
  );
}
