"use client";

import Link from "next/link";
import { useState } from "react";
import styles from "./WebPrimer.module.css";

type Discipline = "it" | "frontend";

const sections = {
  it: {
    title: "Как CSS находит нужную строку",
    explanation:
      "HTML задаёт смысл содержимого. Тег p обрамляет абзац, а атрибут class присваивает ему метку. CSS меняет оформление: перед фигурными скобками стоит селектор, внутри — свойство и его значение.",
    task: "Выдели полужирным только напоминание. Сначала предскажи результат, потом выбери селектор.",
    exercise: "cascade-alarm",
    linkLabel: "Закрепить каскад в редакторе",
    reference:
      "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics/Basic_selectors",
    hint: "В HTML значение class пишут без точки. В CSS точка перед именем означает поиск по классу.",
    choices: [
      {
        value: "p",
        verdict: "Изменились оба абзаца: p находит все элементы этого типа.",
      },
      {
        value: "notice",
        verdict:
          "Ничего не изменилось: здесь нет тега notice. Как обозначить класс?",
      },
      {
        value: ".notice",
        verdict:
          "Верно. Точка указывает на класс, поэтому выделено только напоминание.",
        correct: true,
      },
    ],
  },
  frontend: {
    title: "Как связать страницы сайта",
    explanation:
      "HTML описывает структуру страницы. Тег a превращает текст в ссылку, атрибут href задаёт её адрес. CSS отвечает за вид ссылки, но не за адрес. Для перехода по файлам одного сайта часто достаточно относительного пути.",
    task: "Ты в pages/about.html. Верни читателя на главную index.html в корне сайта. Какой путь записать в href?",
    exercise: "skip-doc",
    linkLabel: "Сделать ссылку внутри страницы",
    reference:
      "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content/Creating_links",
    hint: "Начинай путь из папки текущего документа. Одна точка означает текущую папку, две — родительскую.",
    choices: [
      {
        value: "index.html",
        verdict: "Браузер ищет файл в pages. Главная лежит на уровень выше.",
      },
      {
        value: "../index.html",
        verdict:
          "Верно. Сначала поднимаемся из pages в корень сайта, затем находим главную.",
        correct: true,
      },
      {
        value: "pages/index.html",
        verdict:
          "Папка pages повторилась: мы уже в ней, а путь спускается ещё на один уровень.",
      },
    ],
  },
};

// Only closed choices enter a text preview. Never inject student markup, rules or navigation.
export default function WebPrimer({ discipline }: { discipline: Discipline }) {
  const block = sections[discipline];
  const [picked, setPicked] = useState<number | null>(null);
  const selected = picked === null ? undefined : block.choices[picked];
  const isStyles = discipline === "it";
  const fill = selected?.value ?? "…";
  const example = isStyles
    ? '<p>Занятие в 10:00</p>\n<p class="notice">Возьми тетрадь</p>\n\n' +
      fill +
      " { font-weight: 800; }"
    : "сайт/\n├── index.html\n└── pages/\n    └── about.html\n\n" +
      '<a href="' +
      fill +
      '">На главную</a>';
  const path =
    !isStyles && selected
      ? new URL(
          selected.value,
          "https://example.invalid/site/pages/about.html",
        ).pathname.slice("/site/".length)
      : null;
  return (
    <details className={styles.wrap}>
      <summary>С нуля · {block.title}</summary>
      <div className={styles.body}>
        <p>{block.explanation}</p>
        <div className={styles.panel}>
          <div className={styles.code}>
            <span>
              {isStyles ? "Разметка и стиль" : "Файлы сайта и ссылка"}
            </span>
            <pre>
              <code>{example}</code>
            </pre>
          </div>
          <div className={styles.preview}>
            <span>{isStyles ? "Вид страницы" : "Куда ведёт ссылка"}</span>
            {isStyles ? (
              <div className={styles.lines} data-selector={selected?.value}>
                <p>Занятие в 10:00</p>
                <p className={styles.notice}>Возьми тетрадь</p>
              </div>
            ) : (
              <div>
                <code>pages/about.html</code>
                <div aria-hidden="true">↓</div>
                <code>{path ?? "Выбери путь"}</code>
              </div>
            )}
          </div>
        </div>
        <fieldset>
          <legend>{block.task}</legend>
          <div className={styles.options}>
            {block.choices.map((choice, index) => (
              <button
                type="button"
                key={choice.value}
                aria-pressed={picked === index}
                onClick={() => setPicked(index)}
              >
                <code>{choice.value}</code>
              </button>
            ))}
            {selected && (
              <button type="button" onClick={() => setPicked(null)}>
                Сбросить
              </button>
            )}
          </div>
        </fieldset>
        <p role="status" className={selected?.correct ? styles.ok : undefined}>
          {selected?.verdict}
        </p>
        <details>
          <summary>Подсказка</summary>
          <p>{block.hint}</p>
        </details>
        <p className={styles.links}>
          <Link href={"/sandbox?exercise=" + block.exercise}>
            {block.linkLabel}
          </Link>
          <a href={block.reference} target="_blank" rel="noopener noreferrer">
            Справка MDN (англ., онлайн)
          </a>
        </p>
        <small>
          Разминка для самопроверки. Результат не засчитывается за лабораторную.
        </small>
      </div>
    </details>
  );
}
