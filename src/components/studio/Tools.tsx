"use client";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Notebook } from "./Notebook";
import { Restore } from "./Restore";
import { api, reason, useAcademy } from "./Studio";
import { Heading, lessons, MarkdownText } from "./Learning";

type Card = {
  id: string;
  front: string;
  back: string;
  dueAt: string;
  streak: number;
};
export function Notes() {
  return (
    <div className="stack">
      <Notebook />
    </div>
  );
}

export function Review() {
  const [cards, list] = useState<Card[]>([]),
    [front, ask] = useState(""),
    [back, answer] = useState(""),
    [notice, info] = useState(""),
    [busy, wait] = useState(false);
  const [show, reveal] = useState(false),
    [now, tick] = useState(0);
  useEffect(() => {
    api<{ cards: Card[] }>("flashcards")
      .then((r) => {
        list(r.cards);
        tick(Date.now());
      })
      .catch((e) => info(reason(e)));
    const h = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(h);
  }, []);
  async function update(
    data:
      | { front: string; back: string }
      | { action: "review"; id: string; rating: string },
  ) {
    wait(true);
    try {
      const { card } = await api<{ card: Card }>("flashcards", data);
      list((old) =>
        [...old.filter((c) => c.id !== card.id), card].sort((a, b) =>
          a.dueAt.localeCompare(b.dueAt),
        ),
      );
      if ("front" in data) {
        ask("");
        answer("");
        info("Карточка добавлена");
      } else
        info(
          "Следующее повторение: " +
            new Date(card.dueAt).toLocaleString("ru-RU"),
        );
      reveal(false);
      if ("front" in data) tick(Date.parse(card.dueAt));
    } catch (e) {
      info(reason(e));
    } finally {
      wait(false);
    }
  }
  const due = cards.filter((c) => new Date(c.dueAt).getTime() <= now),
    card = due[0];
  return (
    <div className="stack">
      <Heading title="Карточки">
        Попробуй ответить вслух до того, как откроешь обратную сторону.
      </Heading>
      <div className="duo">
        <section className="panel stack">
          <div className="kicker">
            К повторению: {due.length} из {cards.length}
          </div>
          {card ? (
            <>
              <h2>{card.front}</h2>
              {show ? (
                <>
                  <p className="preserve">{card.back}</p>
                  <div className="row">
                    {Object.entries({
                      again: "Ещё раз",
                      hard: "Трудно",
                      good: "Помню",
                    }).map(([rating, label]) => (
                      <button
                        key={rating}
                        className="btn"
                        disabled={busy}
                        onClick={() =>
                          update({ action: "review", id: card.id, rating })
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <button className="btn" onClick={() => reveal(true)}>
                  Показать ответ
                </button>
              )}
            </>
          ) : (
            <p>
              {cards.length
                ? "Ближайшее повторение: " +
                  new Date(cards[0].dueAt).toLocaleString("ru-RU")
                : "Создай свою первую карточку справа или ниже."}
            </p>
          )}
          <p role="status">{notice}</p>
        </section>
        <section className="panel stack">
          <h2>Новая карточка</h2>
          <fieldset className="stack" disabled={busy}>
            <label>
              Вопрос
              <textarea
                className="field"
                rows={3}
                value={front}
                maxLength={1000}
                onChange={(e) => ask(e.target.value)}
              />
            </label>
            <label>
              Ответ
              <textarea
                className="field"
                rows={5}
                value={back}
                maxLength={5000}
                onChange={(e) => answer(e.target.value)}
              />
            </label>
            <button
              className="btn primary"
              disabled={!front.trim() || !back.trim()}
              onClick={() => update({ front, back })}
            >
              Добавить карточку
            </button>
          </fieldset>
        </section>
      </div>
    </div>
  );
}

export function Settings() {
  const { settings, setPrefs } = useAcademy();
  const choices = [
    {
      key: "theme",
      title: "Тема",
      values: { dark: "Тёмная", light: "Светлая", system: "Системная" },
    },
    {
      key: "accent",
      title: "Акцент",
      values: { violet: "Сирень", cyan: "Лёд", amber: "Янтарь" },
    },
    {
      key: "scale",
      title: "Размер текста",
      values: { normal: "Обычный", large: "Крупный", small: "Мелкий" },
    },
    {
      key: "density",
      title: "Плотность",
      values: { normal: "Свободная", compact: "Компактная" },
    },
  ];
  return (
    <div className="stack">
      <Heading title="Настройки">
        Изменения хранятся на этом компьютере.
      </Heading>
      <div className="duo">
        <section className="panel stack">
          <h2>Интерфейс</h2>
          {choices.map(({ key, title, values }) => (
            <fieldset className="row" key={key}>
              <legend>{title}</legend>
              {Object.entries(values).map(([v, label]) => (
                <button
                  key={v}
                  className="btn"
                  onClick={() => setPrefs({ [key]: v })}
                  aria-pressed={(settings[key] ?? Object.keys(values)[0]) === v}
                >
                  {label}
                </button>
              ))}
            </fieldset>
          ))}
          <label className="checkline">
            <input
              type="checkbox"
              checked={!!settings.still}
              onChange={(e) => setPrefs({ still: e.target.checked })}
            />
            Уменьшить движение интерфейса
          </label>
        </section>
        <div className="stack">
          <section className="panel stack">
            <h2>Учебная среда</h2>
            <fieldset className="row">
              <legend>Шрифт редактора Monaco</legend>
              {[14, 16, 18].map((size) => (
                <button
                  key={size}
                  type="button"
                  className="btn"
                  aria-pressed={(settings.editorFont ?? 16) === size}
                  onClick={() => setPrefs({ editorFont: size })}
                >
                  {size} px
                </button>
              ))}
            </fieldset>
            <fieldset className="row">
              <legend>Тема редактора</legend>
              {Object.entries({
                "vs-dark": "Тёмная",
                vs: "Светлая",
                "hc-black": "Контрастная",
              }).map(([v, title]) => (
                <button
                  key={v}
                  type="button"
                  className="btn"
                  aria-pressed={(settings.editorTheme ?? "vs-dark") === v}
                  onClick={() => setPrefs({ editorTheme: v })}
                >
                  {title}
                </button>
              ))}
            </fieldset>
            <label className="checkline">
              <input
                type="checkbox"
                checked={settings.focus === true}
                onChange={(e) => setPrefs({ focus: e.target.checked })}
              />
              Режим фокуса в уроках и песочнице
            </label>
            <p>Клавиша Esc возвращает навигацию. Ctrl + K открывает поиск.</p>
          </section>
          <Restore />
        </div>
      </div>
    </div>
  );
}

export function Mentor() {
  const query = useSearchParams();
  const lesson = lessons.find(
    (l) => l.lesson.id === query.get("lesson"),
  )?.lesson;
  const [models, list] = useState<string[] | null>(null),
    [model, pick] = useState(""),
    [message, ask] = useState(""),
    [response, set] = useState(""),
    [busy, wait] = useState(false);
  const controller = useRef<AbortController | null>(null);
  async function connect() {
    try {
      const status = await api<{ available: boolean; models: string[] }>(
        "mentor",
      );
      list(status.models);
      pick(status.models[0] ?? "");
    } catch (e) {
      list([]);
      set(reason(e));
    }
  }
  useEffect(() => {
    const h = setTimeout(() => void connect(), 0);
    return () => {
      clearTimeout(h);
      controller.current?.abort();
    };
  }, []);
  async function send() {
    const abort = new AbortController();
    controller.current = abort;
    wait(true);
    set("");
    try {
      const res = await fetch("/api/mentor", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          message,
          model,
          context: lesson
            ? [lesson.title, lesson.body, lesson.example?.code]
                .join("\n")
                .slice(0, 8000)
            : "",
        }),
        signal: abort.signal,
      });
      if (!res.ok || !res.body)
        throw Error((await res.json()).error || "Модель не ответила.");
      const stream = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let text = "";
      while (true) {
        const { value, done } = await stream.read();
        if (done) break;
        text += value;
        set(text);
      }
      if (!text) set("Модель вернула пустой ответ.");
    } catch (e) {
      set(abort.signal.aborted ? "Ответ остановлен." : reason(e));
    } finally {
      wait(false);
      controller.current = null;
    }
  }
  return (
    <div className="stack article">
      <Heading title="Локальный наставник">
        Ответы Ollama не заменяют проверку кода. Личные заметки не передаются
        модели.
      </Heading>
      <section className="panel stack">
        {models === null ? (
          <p>Проверяем подключение…</p>
        ) : !models.length ? (
          <>
            <h2>Нет доступной модели</h2>
            <p>
              Запусти Ollama с установленной моделью на этом компьютере и
              перезапусти академию с переменной <code>ACADEMY_OLLAMA=1</code>.
              Уроки и задачи доступны и без неё.
            </p>
            <button className="btn" onClick={connect}>
              Проверить подключение
            </button>
          </>
        ) : (
          <>
            <div className="row">
              {models.map((m) => (
                <button
                  key={m}
                  className="btn"
                  disabled={busy}
                  aria-pressed={model === m}
                  onClick={() => pick(m)}
                >
                  {m}
                </button>
              ))}
            </div>
            {lesson && (
              <p>
                В запрос войдут материал и пример из урока «{lesson.title}».
              </p>
            )}
            <label>
              Вопрос или фрагмент кода
              <textarea
                rows={6}
                className="field"
                disabled={busy}
                maxLength={3000}
                value={message}
                onChange={(e) => ask(e.target.value)}
              />
            </label>
            {busy ? (
              <button
                className="btn"
                onClick={() => controller.current?.abort()}
              >
                Остановить
              </button>
            ) : (
              <button
                className="btn primary"
                disabled={!message.trim()}
                onClick={send}
              >
                Спросить
              </button>
            )}
          </>
        )}
        {response && <MarkdownText value={response} />}
      </section>
    </div>
  );
}
