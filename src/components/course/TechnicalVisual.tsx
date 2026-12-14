"use client";
import { useState } from "react";
import css from "./course.module.css";
import memory from "./cpp-visual.module.css";

const nodes = [
  "Клиент",
  "Разрешение имени",
  "Соединение TCP",
  "Проверка TLS для HTTPS",
  "Ответ HTTP",
];
export function NetworkPath() {
  const [step, advance] = useState(0),
    [outage, fail] = useState<"none" | "dns" | "server" | "tls" | "path">(
      "none",
    );
  const stopped =
    (outage === "dns" && step === 1) ||
    (outage === "server" && step === 2) ||
    (outage === "tls" && step === 3);
  const descriptions = [
    "У клиента есть имя службы. Он ещё не знает, на какой IP-адрес обратиться.",
    outage === "dns"
      ? "Имя не разрешилось. До соединения и HTTP ещё не дошло."
      : "DNS вернул адрес. Это не доказывает, что служба слушает нужный порт.",
    outage === "server"
      ? "Адрес известен, но служба не приняла соединение на выбранном порту. HTTP-ответа нет."
      : "Клиент установил соединение с нужным адресом и портом.",
    outage === "tls"
      ? "Сертификат не подтверждён: клиент прекращает HTTPS до отправки HTTP-запроса. Не отключай проверку сертификатов."
      : "Клиент подтвердил, что отвечает нужная служба, и установил защищённое соединение TLS.",
    outage === "path"
      ? "Сервер ответил HTTP 404. Имя, соединение и TLS сработали; проверь путь ресурса."
      : "Сервер ответил HTTP 200: этот ресурс найден и запрос обработан.",
  ];
  return (
    <section
      className={css.visual}
      aria-label="Интерактивная схема сетевого запроса"
    >
      <strong>Где останавливается запрос?</strong>
      <div className={css.actions}>
        <label>
          Условие{" "}
          <select
            className="field"
            value={outage}
            onChange={(e) => {
              fail(e.target.value as typeof outage);
              advance(0);
            }}
          >
            <option value="none">Служба работает</option>
            <option value="dns">Имя не разрешается</option>
            <option value="server">Соединение не установлено</option>
            <option value="tls">Сертификат не подтверждён</option>
            <option value="path">Путь не найден (HTTP 404)</option>
          </select>
        </label>
      </div>
      <ol className={css.nodes} aria-label="Этапы пути">
        {nodes.map((node, i) => (
          <li key={node} aria-current={i === step ? "step" : undefined}>
            {i + 1}. {node}
          </li>
        ))}
      </ol>
      <p role="status">{descriptions[step]}</p>
      <div className={css.actions}>
        <button
          className="btn primary"
          type="button"
          disabled={step === nodes.length - 1 || stopped}
          onClick={() => advance(step + 1)}
        >
          Следующий этап
        </button>
        <button className="btn" type="button" onClick={() => advance(0)}>
          Сначала
        </button>
      </div>
      <small>Это модель пути, а не диагностика твоей сети.</small>
    </section>
  );
}
type MemoryProps = { blockId: string; arrays?: boolean };

function Reference() {
  const [x, setX] = useState(4);
  return (
    <>
      <strong>Два имени, одно число</strong>
      <p>
        Пусть{" "}
        <code>
          int x{4}, y{9}; int&amp; r = x;
        </code>
        . Сначала увеличь число через второе имя. Затем присвой ему значение{" "}
        <code>y</code> и снова увеличь. Изменилась ли сама <code>y</code>?
      </p>
      <div className={memory.slots}>
        <div className={memory.selected}>
          <small>Первое число</small>
          <strong>x · r</strong>
          <span>{x}</span>
        </div>
        <div>
          <small>Второе число</small>
          <strong>y</strong>
          <span>9</span>
        </div>
      </div>
      <div className={css.actions}>
        <button
          className="btn primary"
          type="button"
          onClick={() => setX((v) => v + 1)}
        >
          Увеличить через r
        </button>
        <button className="btn" type="button" onClick={() => setX(9)}>
          Присвоить r = y
        </button>
        <button className="btn" type="button" onClick={() => setX(4)}>
          Сбросить
        </button>
      </div>
      <p role="status">
        <code>
          x = {x}, r = {x}, y = 9
        </code>
        . Присваивание копирует число из <code>y</code> в <code>x</code>, а не
        меняет связь <code>r</code> с <code>x</code>.
      </p>
    </>
  );
}

function Board() {
  const data = [
    [3, 0, 2],
    [4, 1, 3],
  ];
  const [col, setCol] = useState(false);
  const [line, choose] = useState(0);
  const groups = col ? data[0].map((_, j) => data.map((row) => row[j])) : data;
  const sums = groups.map((group) => group.reduce((a, b) => a + b, 0));
  return (
    <>
      <strong>Что суммирует внутренний цикл?</strong>
      <p>
        Числа остаются на местах. Выбери способ обхода, затем нажми на число:
        подсветится весь проход внутреннего цикла при этом значении внешнего
        индекса.
      </p>
      <div className={css.actions} role="group" aria-label="Что суммировать">
        <button
          type="button"
          className={"btn " + css.cell}
          aria-pressed={!col}
          onClick={() => {
            setCol(false);
            choose(0);
          }}
        >
          Строки
        </button>
        <button
          type="button"
          className={"btn " + css.cell}
          aria-pressed={col}
          onClick={() => {
            setCol(true);
            choose(0);
          }}
        >
          Столбцы
        </button>
      </div>
      <div className={memory.table}>
        {data.flatMap((row, i) =>
          row.map((v, j) => (
            <button
              key={i * 3 + j}
              onClick={() => choose(col ? j : i)}
              type="button"
              aria-label={`board[${i}][${j}] = ${v}`}
              aria-pressed={line === (col ? j : i)}
            >
              <small>
                [{i}][{j}]
              </small>
              <strong>{v}</strong>
            </button>
          )),
        )}
      </div>
      <p role="status">
        При{" "}
        <code>
          {col ? "j" : "i"} = {line}
        </code>{" "}
        меняется <code>{col ? "i" : "j"}</code>: {groups[line].join(" + ")} ={" "}
        {sums[line]}. Суммы {col ? "столбцов" : "строк"}: {sums.join(", ")}.
      </p>
    </>
  );
}

function Allocation() {
  const [step, setStep] = useState<"empty" | "live" | "freed" | "cleared">(
    "empty",
  );
  const [n, setN] = useState(3);
  const [written, setWritten] = useState(false);
  const live = step === "live";
  return (
    <>
      <strong>Когда доступны ячейки?</strong>
      <p>
        Здесь показана успешная ветвь после проверки размера и выделения памяти.
        Сравни запись в последний элемент при длине 3 и 1. Что окажется в
        первом?
      </p>
      <div className={css.actions} role="group" aria-label="Длина массива">
        {[1, 2, 3].map((length) => (
          <button
            type="button"
            key={length}
            className={"btn " + css.cell}
            disabled={live || step === "freed"}
            aria-pressed={n === length}
            onClick={() => setN(length)}
          >
            n = {length}
          </button>
        ))}
      </div>
      {live && (
        <div className={memory.slots}>
          {Array.from({ length: n }, (_, i) => (
            <div
              key={i}
              className={i === n - 1 && written ? memory.selected : undefined}
            >
              <small>data[{i}]</small>
              <strong>{i === n - 1 && written ? 9 : 0}</strong>
            </div>
          ))}
        </div>
      )}
      <div className={css.actions}>
        <button
          className="btn"
          type="button"
          disabled={live || step === "freed"}
          onClick={() => {
            setStep("live");
            setWritten(false);
          }}
        >
          Выделить память
        </button>
        <button
          className="btn"
          type="button"
          disabled={!live || written}
          onClick={() => setWritten(true)}
        >
          Записать 9 в конец
        </button>
        <button
          className="btn"
          type="button"
          disabled={!live}
          onClick={() => setStep("freed")}
        >
          Освободить память
        </button>
        <button
          className="btn"
          type="button"
          disabled={step !== "freed"}
          onClick={() => setStep("cleared")}
        >
          Обнулить указатель
        </button>
      </div>
      <p role="status">
        {live ? (
          <>
            <code>data[0] = {n === 1 && written ? 9 : 0}</code>.{" "}
            {n === 1
              ? "Первый элемент и последний — одна ячейка."
              : "Последний индекс: " + (n - 1) + "."}{" "}
            Длина этого блока больше не меняется.
          </>
        ) : step === "freed" ? (
          <>
            Выполнено <code>delete[] data;</code>. Объектов больше нет.
            Указатель стал висячим. Читать ячейки или повторять удаление нельзя.
          </>
        ) : (
          <>
            <code>data = nullptr;</code> Память{" "}
            {step === "cleared" ? "уже освобождена" : "ещё не выделена"}.
            Обнуление не заменяет <code>delete[]</code>.
          </>
        )}
      </p>
    </>
  );
}

function Resize() {
  const [columns, resize] = useState<0 | 2 | 3>(0);
  const [at, select] = useState(1);
  const cells =
    columns === 0 ? [3, 8] : [3, 8, ...Array<number>(columns * 2 - 2).fill(0)];
  const width = columns || 2;
  const row = Math.floor(at / width),
    col = at % width;
  return (
    <>
      <strong>Новый блок, старая пара, другие индексы</strong>
      <p>
        Исходно есть два числа. Выбери размер нового массива, затем ячейку,
        чтобы увидеть её смещение от начала. Индексация с нуля.
      </p>
      <div className={css.actions}>
        {([2, 3] as const).map((w) => (
          <button
            key={w}
            type="button"
            className="btn"
            disabled={columns !== 0}
            onClick={() => {
              resize(w);
              select(2 * w - 1);
            }}
          >
            Увеличить до 2 × {w}
          </button>
        ))}
        <button
          type="button"
          className="btn"
          onClick={() => {
            resize(0);
            select(1);
          }}
        >
          Сбросить
        </button>
      </div>
      <div
        className={memory.table}
        style={{ gridTemplateColumns: `repeat(${width},minmax(0,1fr))` }}
      >
        {cells.map((v, i) => (
          <button
            type="button"
            key={i}
            aria-pressed={i === at}
            onClick={() => select(i)}
          >
            <small>a[{i}]</small>
            <strong>{v}</strong>
          </button>
        ))}
      </div>
      <p role="status">
        Индекс: {at}. Строка × число столбцов + столбец: {row} × {width} + {col}{" "}
        = {at}.{" "}
        {columns === 0
          ? "Длина старого блока — 2."
          : "Выделили новый блок с нулями, скопировали в начало только два прежних элемента и освободили старый блок. Адреса предыдущих элементов недействительны."}
      </p>
    </>
  );
}

function Pointers({ arrays }: { arrays: boolean }) {
  const initial = arrays ? [4, 9, 16] : [4, 9];
  const [values, set] = useState(initial);
  const [target, point] = useState<number | null>(null);
  const end = target === values.length;
  const valid = target !== null && !end;
  const names = arrays ? ["items[0]", "items[1]", "items[2]"] : ["x", "y"];
  function increment(index: number) {
    set((old) => old.map((n, i) => (i === index ? n + 1 : n)));
  }
  return (
    <>
      <strong>
        {arrays
          ? "Где заканчивается массив?"
          : "Почему ссылка остаётся на месте?"}
      </strong>
      <p>
        {arrays ? (
          <>
            В модели <code>int items[]&#123;4, 9, 16&#125;;</code>. Установи{" "}
            <code>p</code> на первый элемент и сдвигай до позиции сразу за
            последним. На каком шаге читать значение уже нельзя?
          </>
        ) : (
          <>
            Пусть <code>int&amp; r = x;</code>. Переведи <code>p</code> с первой
            ячейки на вторую. Сравни, какое число меняют <code>++r</code> и{" "}
            <code>++(*p)</code>.
          </>
        )}
      </p>
      <div className={css.actions} role="group" aria-label="Куда указывает p">
        {values.map((value, i) => (
          <button
            className={"btn " + css.cell}
            key={i}
            type="button"
            aria-pressed={i === target}
            onClick={() => point(i)}
          >
            <code>
              {names[i]} = {value}
            </code>
          </button>
        ))}
        <button
          className={"btn " + css.cell}
          type="button"
          aria-pressed={target === null}
          onClick={() => point(null)}
        >
          Выбрать nullptr
        </button>
      </div>
      <div className={memory.slots}>
        {values.map((v, i) => (
          <div key={i} className={target === i ? memory.selected : undefined}>
            <small>&amp;{names[i]}</small>
            <strong>{arrays ? "A + " + i : i === 0 ? "A" : "B"}</strong>
            <span>{v}</span>
            {i === target && <b>↑ p</b>}
            {!arrays && i === 0 && <b>↑ r</b>}
          </div>
        ))}
        {arrays && (
          <div className={end ? memory.selected : undefined}>
            <small>Граница</small>
            <strong>A + 3</strong>
            <span>Нет ячейки</span>
            {end && <b>↑ p</b>}
          </div>
        )}
      </div>
      <p role="status">
        {target === null ? (
          <>
            {" "}
            <code>p = nullptr</code>. Цели нет, <code>*p</code> недоступно.
          </>
        ) : end ? (
          <>
            <code>p = items + 3</code>. Это допустимая граница для сравнения, но
            здесь нет элемента. Нельзя разыменовывать или идти дальше.
          </>
        ) : (
          <>
            <code>
              p = &amp;{names[target]}; *p = {values[target]}
            </code>
            .{" "}
            {arrays ? (
              <code>p - items = {target}</code>
            ) : target === 0 ? (
              "Указатель и ссылка ведут к одному числу."
            ) : (
              "Указатель ведёт к y, а ссылка по-прежнему к x."
            )}
          </>
        )}
        {!arrays && (
          <>
            {" "}
            <code>&amp;r == &amp;x</code>, поэтому <code>r = {values[0]}</code>.
          </>
        )}
      </p>
      <div className={css.actions}>
        <button
          className="btn primary"
          type="button"
          disabled={!valid}
          onClick={() => {
            if (valid) increment(target);
          }}
        >
          Увеличить значение через *p
        </button>
        {arrays ? (
          <button
            className="btn"
            type="button"
            disabled={!valid}
            onClick={() => {
              if (valid) point(target + 1);
            }}
          >
            Сдвинуть указатель: ++p
          </button>
        ) : (
          <button className="btn" type="button" onClick={() => increment(0)}>
            Увеличить через r
          </button>
        )}
        <button
          className="btn"
          type="button"
          onClick={() => {
            set(initial);
            point(null);
          }}
        >
          Сбросить
        </button>
      </div>
      <small>
        {arrays
          ? "A обозначает адрес первого элемента. Смещения даны в элементах, а не в байтах."
          : "A и B — условные адреса, не реальные числа. Соседство на рисунке не означает соседство в памяти."}
      </small>
    </>
  );
}

export function CppMemory({ arrays = false, blockId }: MemoryProps) {
  const variant = {
    "cpp-b09": { label: "Модель ссылки", content: <Reference /> },
    "cpp-b11": { label: "Обход двумерного массива", content: <Board /> },
    "cpp-b17": {
      label: "Время жизни динамического массива",
      content: <Allocation />,
    },
    "cpp-b18": { label: "Перенос и индексация данных", content: <Resize /> },
  }[blockId] ?? {
    label: arrays ? "Модель адресов массива" : "Модель указателя",
    content: <Pointers arrays={arrays} />,
  };
  return (
    <section
      key={blockId}
      className={css.visual + " " + memory.lab}
      aria-label={variant.label}
    >
      {variant.content}
      <small>
        Это учебная модель. Она не исполняет C++ и не обращается к памяти
        компьютера.
      </small>
    </section>
  );
}
