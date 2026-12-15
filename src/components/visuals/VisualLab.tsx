"use client";
import { useState } from "react";
import {
  Braces,
  Clock3,
  Database,
  Globe2,
  Layers,
  MoveRight,
  Pointer,
  Server,
  ShieldCheck,
} from "lucide-react";
import styles from "./visual.module.css";
import Experiments from "./Experiments";
import Concepts from "./Concepts";

type Track = "cpp" | "frontend" | "devops";
type Step = { title: string; caption: string; nodes: [string, string, string] };
const sequences: Record<
  Track,
  { title: string; intro: string; steps: Step[] }
> = {
  cpp: {
    title: "Указатель и время жизни",
    intro:
      "Пошаговая модель. Адрес условный; опасное выражение не исполняется.",
    steps: [
      {
        title: "Локальная переменная",
        caption:
          "Создаём p со значением nullptr. Внутри вложенного блока создаём x с условным адресом 0x1000. Пока указатель пуст, разыменовывать его нельзя.",
        nodes: ["x = 7", "p = nullptr", "Объект жив"],
      },
      {
        title: "p = &x",
        caption:
          "Оператор & получает адрес x. Указатель хранит адрес, а не число 7.",
        nodes: ["x = 7", "p → 0x1000", "Объект жив"],
      },
      {
        title: "*p = 12",
        caption:
          "Разыменование обращается к существующему объекту. Изменилось значение x; адрес остался прежним.",
        nodes: ["x = 12", "p → 0x1000", "Объект жив"],
      },
      {
        title: "Выход из блока x",
        caption:
          "Если p живёт дольше x, его нельзя разыменовывать: время жизни объекта закончилось.",
        nodes: ["x: уничтожен", "p: адрес недействителен", "Чтение запрещено"],
      },
    ],
  },
  frontend: {
    title: "Очереди JavaScript",
    intro:
      "Пример: синхронный код, уже выполненный Promise и таймер. Предскажи порядок журнала.",
    steps: [
      {
        title: "Синхронный вызов",
        caption:
          "Стек выполняет текущий скрипт. Таймер ждёт очереди задач, а обработчик Promise — очереди микрозадач.",
        nodes: ["script", "Promise", "таймер"],
      },
      {
        title: "Конец скрипта",
        caption:
          "Журнал уже содержит «синхронно». Стек пуст: среда может обработать микрозадачи.",
        nodes: ["пуст", "Promise", "таймер"],
      },
      {
        title: "Обработка Promise",
        caption:
          "До следующей задачи среда обработает микрозадачи текущей очереди. Журнал: синхронно → Promise.",
        nodes: ["Promise", "пусто", "таймер"],
      },
      {
        title: "Обработка таймера",
        caption:
          "Журнал: синхронно → Promise → таймер. Задержка 0 не делает таймер синхронным.",
        nodes: ["таймер", "пусто", "пусто"],
      },
    ],
  },
  devops: {
    title: "Как проходит HTTP-запрос",
    intro:
      "Учебная модель запроса через прокси, без реального сетевого трафика.",
    steps: [
      {
        title: "Поиск адреса",
        caption:
          "DNS сопоставляет имя с IP. Успешный DNS ничего не говорит о доступности сервиса.",
        nodes: ["Поиск DNS", "ожидание", "ожидание"],
      },
      {
        title: "Соединение с прокси",
        caption:
          "Клиент обращается по полученному адресу. В HTTPS проверяется сертификат для имени.",
        nodes: ["HTTPS", "соединение", "ожидание"],
      },
      {
        title: "Проксирование",
        caption:
          "Прокси выбирает приложение по пути запроса. Если внутренний сервер недоступен, прокси может вернуть 502.",
        nodes: ["ждёт", "маршрутизирует", "обрабатывает"],
      },
      {
        title: "Ответ",
        caption:
          "Статус HTTP сообщает результат запроса, а не состояние всех зависимостей. Проверяй содержимое и реальные операции.",
        nodes: ["200", "передал", "ответил"],
      },
    ],
  },
};

const symbols = {
  cpp: [Database, Pointer, ShieldCheck],
  frontend: [Braces, Layers, Clock3],
  devops: [Globe2, MoveRight, Server],
} as const;
const labels = {
  cpp: ["Переменная", "Указатель", "Состояние"],
  frontend: ["Стек", "Микрозадачи", "Очередь задач"],
  devops: ["Клиент", "Прокси", "Сервис"],
} as const;
export default function VisualLab({ track }: { track: Track }) {
  const [index, setIndex] = useState(0);
  const data = sequences[track];
  const step = data.steps[index];
  return (
    <>
      <section className={styles.card} aria-label={data.title}>
        <header>
          <span>Интерактивная модель</span>
          <h2>{data.title}</h2>
          <p>{data.intro}</p>
        </header>
        <div aria-live="polite" aria-atomic="true">
          <ol className={styles.diagram}>
            {step.nodes.map((node, i) => {
              const Icon = symbols[track][i];
              const changed =
                index > 0 && data.steps[index - 1].nodes[i] !== node;

              return (
                <li key={i} data-changed={changed}>
                  <div>
                    <Icon aria-hidden size={18} />
                    {labels[track][i]}
                  </div>
                  <code>{node}</code>
                </li>
              );
            })}
          </ol>
          <h3>{step.title}</h3>
          <p>{step.caption}</p>
        </div>
        <div className={styles.timeline} aria-hidden>
          {data.steps.map((item, i) => (
            <span key={item.title} data-filled={i <= index} />
          ))}
        </div>
        <div className={styles.actions}>
          <button
            type="button"
            onClick={() => setIndex(0)}
            disabled={index === 0}
          >
            Сначала
          </button>
          <button
            type="button"
            onClick={() => setIndex((n) => Math.max(0, n - 1))}
            disabled={index === 0}
          >
            Назад
          </button>
          <span aria-label="Текущий шаг">
            {index + 1} / {data.steps.length}
          </span>
          <button
            type="button"
            className={styles.primary}
            onClick={() =>
              setIndex((n) => Math.min(data.steps.length - 1, n + 1))
            }
            disabled={index === data.steps.length - 1}
          >
            Далее
          </button>
        </div>
      </section>
      <Experiments track={track} />
      <Concepts track={track} />
    </>
  );
}
