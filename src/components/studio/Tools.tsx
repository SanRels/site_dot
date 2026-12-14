"use client";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { projects } from "@/content/catalog";
import { api, reason, useAcademy } from "./Studio";
import { Heading, lessons, MarkdownText } from "./Learning";

type Note = { id: string; title: string; body: string };
type Card = {
  id: string;
  front: string;
  back: string;
  dueAt: string;
  streak: number;
};
export function Notes() {
  const query = useSearchParams();
  const requested = query.get("id");
  const source =
    lessons.find((l) => l.lesson.id === query.get("lesson"))?.lesson ??
    projects.find((p) => p.id === query.get("project"));
  const blank = { id: "", title: source?.title ?? "", body: "" };
  const [notes, list] = useState<Note[]>([]),
    [note, edit] = useState<Note>(blank),
    [status, info] = useState(""),
    [busy, wait] = useState(false),
    [filter, setFilter] = useState("");
  useEffect(() => {
    let stale = false;
    api<{ notes: Note[] }>("notes")
      .then(({ notes }) => {
        if (stale) return;
        list(notes);
        const item = notes.find((n) => n.id === requested);
        if (item) edit(item);
      })
      .catch((e) => info(reason(e)));
    return () => {
      stale = true;
    };
  }, [requested]);
  async function save() {
    if (busy || !note.title.trim()) return;
    wait(true);
    try {
      const { note: n } = await api<{ note: Note }>("notes", {
        ...note,
        id: note.id || undefined,
      });
      list((prev) => [n, ...prev.filter((p) => p.id !== n.id)]);
      edit(n);
      info("Сохранено");
    } catch (e) {
      info(reason(e));
    } finally {
      wait(false);
    }
  }
  async function remove() {
    if (!confirm("Удалить эту заметку?")) return;
    wait(true);
    try {
      await api("notes?id=" + note.id, undefined, "DELETE");
      list((prev) => prev.filter((p) => p.id !== note.id));
      edit(blank);
      info("Заметка удалена");
    } catch (e) {
      info(reason(e));
    } finally {
      wait(false);
    }
  }
  function open(n: Note) {
    if (
      status === "Не сохранено" &&
      !confirm("Оставить изменения без сохранения?")
    )
      return;
    edit(n);
    info("");
  }
  return (
    <div className="stack">
      <Heading title="Заметки">
        Markdown с локальным предпросмотром. Сохрани изменения перед уходом.
      </Heading>
      <div className="deskGrid">
        <aside className="panel stack">
          <button className="btn" disabled={busy} onClick={() => open(blank)}>
            Новая заметка
          </button>
          <input
            className="field"
            placeholder="Поиск по заметкам"
            aria-label="Поиск по заметкам"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          {notes
            .filter((n) =>
              (n.title + " " + n.body)
                .toLowerCase()
                .includes(filter.toLowerCase()),
            )
            .map((n) => (
              <button
                key={n.id}
                className="btn"
                aria-pressed={n.id === note.id}
                disabled={busy}
                onClick={() => open(n)}
              >
                {n.title}
              </button>
            ))}
        </aside>
        <div className="stack">
          <fieldset className="stack" disabled={busy}>
            <label>
              Заголовок
              <input
                className="field"
                maxLength={150}
                value={note.title}
                onChange={(e) => {
                  edit({ ...note, title: e.target.value });
                  info("Не сохранено");
                }}
              />
            </label>
            <label>
              Текст заметки
              <textarea
                className="field"
                maxLength={30000}
                rows={10}
                value={note.body}
                onChange={(e) => {
                  edit({ ...note, body: e.target.value });
                  info("Не сохранено");
                }}
              />
            </label>
            <div className="row">
              <button
                className="btn primary"
                disabled={!note.title.trim()}
                onClick={save}
              >
                Сохранить
              </button>
              {note.id && (
                <button className="btn" onClick={remove}>
                  Удалить
                </button>
              )}
              <span role="status">{status}</span>
            </div>
          </fieldset>
          {note.body && (
            <div className="panel">
              <div className="kicker">Предпросмотр</div>
              <MarkdownText value={note.body} />
            </div>
          )}
        </div>
      </div>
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
  const [notice, info] = useState("");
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
  async function restore(file: File) {
    try {
      if (file.size > 1048576) throw Error("Размер файла превышает 1 МБ");
      const payload = JSON.parse(await file.text());
      const result = await api<{ imported: number; skipped: number }>(
        "backup",
        payload,
      );
      info(
        "Заметок добавлено: " +
          result.imported +
          ". Пропущено: " +
          result.skipped,
      );
    } catch (e) {
      info(e instanceof SyntaxError ? "Некорректный файл JSON" : reason(e));
    }
  }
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
        <section className="panel stack">
          <h2>Личные данные</h2>
          <p>
            Копия содержит заметки, карточки, попытки и настройки. Черновики
            кода остаются в браузере.
          </p>
          <a href="/api/backup" className="btn" download>
            Скачать копию JSON
          </a>
          <h3>Восстановить заметки</h3>
          <p>
            Импортирует только отсутствующие заметки из копии до 1 МБ. Остальные
            данные не изменятся.
          </p>
          <input
            type="file"
            aria-label="Импортировать заметки из JSON"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void restore(file);
              e.target.value = "";
            }}
          />
          <p role="status">{notice}</p>
        </section>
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
