"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Cpu,
  CodeXml,
  History,
  ShieldCheck,
  Terminal,
  Unplug,
} from "lucide-react";
import css from "./mentor.module.css";
import { useSearchParams } from "next/navigation";
import { Heading, lessons, MarkdownText } from "../studio/Learning";
import { api, reason, useAcademy } from "../studio/Studio";

type Entry = {
  id: number;
  role: "user" | "assistant";
  content: string;
  model: string;
  status: "complete" | "error" | "interrupted" | "streaming";
  createdAt: string;
};
type Page = { messages: Entry[]; more: boolean };

type ModelStatus = {
  available: boolean;
  models: string[];
  reason?: "disabled" | "offline";
};
const presets = [
  [
    "Подсказка",
    "Помоги найти следующий шаг. Не показывай готовое решение, задай один наводящий вопрос.",
  ],
  [
    "Проверка кода",
    "Разбери приложенный код: где нарушена логика? Предложи граничный случай и объясни, что проверить.",
  ],
  [
    "Разбор ошибки",
    "Объясни приложенную ошибку простыми словами. С чего начать проверку и почему?",
  ],
  [
    "Повторение",
    "Проверь, как я понял тему. Задавай по одному вопросу и жди моего ответа.",
  ],
] as const;
const guideCases = [
  {
    id: "cpp",
    label: "C++",
    icon: Cpu,
    issue: "Значение после вызова не меняется",
    check:
      "Найди параметр функции. Если передано число по значению, функция работает с копией. Сравни адреса исходной переменной и той, которую меняешь.",
    question:
      "Что изменится, если передать адрес исходного объекта и проверить его до разыменования?",
    href: "/manuals/cpp/algorithms/cpp-11",
    action: "Разобрать указатели",
  },
  {
    id: "web",
    label: "Фронтенд",
    icon: CodeXml,
    issue: "Кнопка не реагирует на клик",
    check:
      "Открой консоль и проверь результат поиска кнопки. Если получен null, сравни id в разметке и селекторе. Затем проверь, успел ли браузер прочитать кнопку до запуска скрипта.",
    question: "Что произойдёт на другой странице, где такой кнопки вообще нет?",
    href: "/manuals/frontend/frontend/frontend-08",
    action: "Проверить события на сайте",
  },
  {
    id: "ops",
    label: "DevOps",
    icon: Terminal,
    issue: "Страница не открывается",
    check:
      "Раздели два случая. Код 404 означает, что сервер ответил, но ресурс не найден. При отказе в соединении ответа HTTP ещё нет. Сначала проверь адрес и порт.",
    question: "Что сравнить до и после остановки своего учебного сервера?",
    href: "/manuals/devops/devops",
    action: "Открыть маршрут DevOps",
  },
] as const;

function OfflineGuide() {
  const [choice, setChoice] = useState(0);
  const topic = guideCases[choice];
  return (
    <section
      className={"panel stack " + css.guide}
      aria-labelledby="mentor-guide-title"
    >
      <div className={css.eyebrow}>
        <BookOpen size={19} aria-hidden />
        Разбор без ИИ
      </div>
      <h2 id="mentor-guide-title">С чего начать проверку</h2>
      <div className={css.chips} role="group" aria-label="Выбери тему разбора">
        {guideCases.map(({ id, icon: Icon, label }, i) => (
          <button
            type="button"
            key={id}
            onClick={() => setChoice(i)}
            aria-pressed={i === choice}
          >
            <Icon size={18} aria-hidden />
            {label}
          </button>
        ))}
      </div>
      <div className={css.example} aria-live="polite">
        <strong>{topic.issue}</strong>
        <p>{topic.check}</p>
        <p>{topic.question}</p>
      </div>
      <Link href={topic.href} className="textlink">
        {topic.action}
        <ArrowRight size={17} aria-hidden />
      </Link>
    </section>
  );
}
function Setup() {
  return (
    <details className={css.setup}>
      <summary>Как подключить Ollama без подписки</summary>
      <div
        className="stack"
        style={{ marginTop: "1rem", overflowWrap: "anywhere" }}
      >
        <p>
          1. Установи Ollama для Linux. Если служба ещё не запущена, открой
          отдельный терминал и запусти её только на этом компьютере:
        </p>
        <code>OLLAMA_NO_CLOUD=1 OLLAMA_HOST=127.0.0.1:11434 ollama serve</code>
        <p>
          Если служба уже работает, проверь эти два параметра в её настройках и
          не запускай второй экземпляр.
        </p>
        <p>
          2. Выбери <strong>одну</strong> модель и загрузи её во втором
          терминале. Интернет нужен для скачивания. Академия не загружает модели
          сама.
        </p>
        <code>ollama pull qwen2.5-coder:7b</code>
        <p>
          Для RTX 4060 с 8 ГБ видеопамяти начни с 7B в формате Q4_K_M: загрузка
          около 4,7 ГБ. Для весов и рабочего контекста ориентируйся на 6–8 ГБ
          свободной памяти. Это оценка, не замер.
        </p>
        <code>ollama pull qwen2.5-coder:3b</code>
        <p>
          При нехватке памяти вместо 7B попробуй 3B Q4_K_M: загрузка около 1,9
          ГБ. Команда <code>ollama ps</code> покажет распределение нагрузки
          после первого ответа.
        </p>
        <p>
          3. Дождись сохранения изменений. В папке академии останови сервер и
          запусти его с доступом к локальной модели:
        </p>
        <code>./stop.sh</code>
        <code>ACADEMY_OLLAMA=1 ./start.sh</code>
        <p>
          4. Открой наставника и выбери модель. Если загружал её при открытой
          странице, нажми «Проверить подключение».
        </p>
      </div>
    </details>
  );
}
export default function MentorPanel() {
  const { settings, ready, setPrefs } = useAcademy();
  const query = useSearchParams();
  const lesson = lessons.find(
    (l) => l.lesson.id === query.get("lesson"),
  )?.lesson;
  const [models, list] = useState<string[] | null>(null);
  const [checking, setChecking] = useState(false);
  const [connection, setConnection] = useState<ModelStatus["reason"]>();
  const [snippet, setSnippet] = useState("");
  const [filter, setFilter] = useState("");
  const [message, ask] = useState("");
  const [reply, setReply] = useState("");
  const [notice, info] = useState("");
  const [busy, wait] = useState(false);
  const [saving, setSaving] = useState(false);
  const [includeLesson, attach] = useState(true);
  const [previous, select] = useState<Entry | null>(null);
  const [history, show] = useState<Page | null>(null);
  const [historyError, warn] = useState("");
  const [loading, reading] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const model =
    models?.find((m) => m === settings.mentorModel) ?? models?.[0] ?? "";
  const remember = settings.mentorHistory !== false;

  async function connect() {
    setChecking(true);
    try {
      const status = await api<ModelStatus>("mentor");
      setConnection(status.reason);
      list(status.models);
      info("");
    } catch (e) {
      list([]);
      setConnection("offline");
      info(reason(e));
    } finally {
      setChecking(false);
    }
  }
  async function refresh(before?: number) {
    reading(true);
    try {
      const page = await api<Page>(
        "mentor-history" + (before ? "?before=" + before : ""),
      );
      show((old) =>
        before && old
          ? { messages: [...page.messages, ...old.messages], more: page.more }
          : page,
      );
      warn("");
    } catch (e) {
      warn(reason(e));
    } finally {
      reading(false);
    }
  }
  useEffect(() => {
    const timer = setTimeout(() => {
      void connect();
      void refresh();
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.current?.abort();
    };
  }, []);
  async function change(values: Record<string, string | boolean>) {
    setSaving(true);
    const ok = await setPrefs(values);
    info(
      ok
        ? ""
        : "Не удалось сохранить настройку. Проверь подключение к академии.",
    );
    setSaving(false);
  }
  async function clear() {
    if (
      !window.confirm(
        "Удалить все сообщения наставника из локальной базы? В ранее созданных резервных копиях они останутся.",
      )
    )
      return;
    reading(true);
    try {
      await api("mentor-history", { confirm: true }, "DELETE");
      show({ messages: [], more: false });
      warn("");
      select(null);
      setReply("");
      info("История очищена.");
    } catch (e) {
      warn(reason(e));
    } finally {
      reading(false);
    }
  }
  const context = [
    snippet.trim() ? "Фрагмент кода или вывод: " + snippet : "",
    previous ? "Предыдущее сообщение: " + previous.content.slice(0, 3000) : "",
    lesson && includeLesson
      ? [lesson.title, lesson.body, lesson.example?.code].join("\n")
      : "",
  ]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 8000);
  const hits = history?.messages.filter((entry) =>
    entry.content
      .toLocaleLowerCase("ru-RU")
      .includes(filter.trim().toLocaleLowerCase("ru-RU")),
  );
  async function send() {
    if (controller.current || !ready || !model || !message.trim()) return;
    const abort = new AbortController();
    controller.current = abort;
    wait(true);
    setReply("");
    info("");
    let received = false;
    try {
      const res = await fetch("/api/mentor", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message, model, context, remember }),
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
        received = true;
        setReply(text);
      }
      if (!text.trim()) throw Error("Модель вернула пустой ответ.");
      ask("");
      setSnippet("");
      select(null);
      info(
        res.headers.get("x-mentor-saved") === "1"
          ? "Ответ сохранён на устройстве."
          : "Запрос не сохранён в истории.",
      );
    } catch (e) {
      info(
        abort.signal.aborted
          ? "Ответ остановлен."
          : received
            ? "Ответ прерван. Показан только полученный фрагмент."
            : reason(e),
      );
    } finally {
      if (remember) await refresh();
      wait(false);
      controller.current = null;
    }
  }
  return (
    <div className={css.frame}>
      <Heading title="Локальный наставник">
        Ответы Ollama не заменяют проверку кода. Личные заметки не передаются
        модели.
      </Heading>
      <div className={css.layout}>
        <section
          className={"panel stack " + css.connection}
          aria-label="Подключение и диалог"
        >
          <div className={css.eyebrow}>
            <ShieldCheck aria-hidden size={19} />
            На этом компьютере
          </div>
          <label className={"row " + css.toggle}>
            <input
              type="checkbox"
              checked={remember}
              disabled={!ready || saving || busy}
              onChange={(e) => void change({ mentorHistory: e.target.checked })}
            />
            Сохранять новые вопросы и ответы на этом устройстве
          </label>
          {models === null ? (
            <p>Проверяем подключение…</p>
          ) : !models.length ? (
            <>
              <div className={css.offline}>
                <span className={css.sign}>
                  <Unplug aria-hidden size={24} />
                </span>
                <h2>Нет доступной модели</h2>
              </div>
              <p role="status">
                {connection === "disabled"
                  ? "Доступ к Ollama выключен в академии."
                  : connection === "offline"
                    ? "Нет связи с локальной службой Ollama. Проверь, что она работает на 127.0.0.1:11434."
                    : "Ollama подключена, но не нашлось установленных локальных моделей."}{" "}
                Уроки, задачи и сохранённая история доступны и без неё.
              </p>
              <Setup />
              <button
                type="button"
                className="btn primary"
                disabled={checking}
                onClick={connect}
              >
                {checking ? "Проверяем подключение…" : "Проверить подключение"}
              </button>
            </>
          ) : (
            <>
              <div className="row">
                <strong>Ollama подключена</strong>
                <button
                  className="btn"
                  disabled={busy || saving || checking}
                  onClick={connect}
                >
                  Проверить подключение
                </button>
                {models.map((m) => (
                  <button
                    key={m}
                    className="btn"
                    disabled={!ready || busy || saving}
                    aria-pressed={model === m}
                    onClick={() => void change({ mentorModel: m })}
                  >
                    {m}
                  </button>
                ))}
              </div>
              {lesson && (
                <label className="row">
                  <input
                    type="checkbox"
                    checked={includeLesson}
                    disabled={busy}
                    onChange={(e) => attach(e.target.checked)}
                  />
                  Приложить материал и пример из урока «{lesson.title}»
                </label>
              )}
              {previous && (
                <div className="row">
                  <p>
                    К вопросу приложено сообщение из истории (до 3000 знаков):{" "}
                    {previous.content.slice(0, 80)}
                    {previous.content.length > 80 ? "…" : ""}
                  </p>
                  <button
                    className="btn"
                    disabled={busy}
                    onClick={() => select(null)}
                  >
                    Убрать
                  </button>
                </div>
              )}
              <div className="row" aria-label="Шаблоны вопросов">
                {presets.map(([label, question]) => (
                  <button
                    type="button"
                    className="btn"
                    key={label}
                    disabled={busy || !!message.trim()}
                    onClick={() => {
                      ask(question);
                      document.getElementById("mentor-question")?.focus();
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <label>
                Вопрос или фрагмент кода
                <textarea
                  id="mentor-question"
                  rows={6}
                  className="field"
                  disabled={busy}
                  maxLength={3000}
                  value={message}
                  onChange={(e) => ask(e.target.value)}
                />
              </label>
              <details>
                <summary style={{ cursor: "pointer" }}>
                  Приложить код или текст ошибки{" "}
                  {snippet ? "(" + snippet.length + " знаков)" : ""}
                </summary>
                <p>
                  Вставь только нужные строки без ключей и личных данных.
                  Редактор не читается автоматически. Вложение не сохраняется
                  отдельно, но модель может процитировать его в ответе.
                </p>
                <textarea
                  aria-label="Код или ошибка"
                  rows={5}
                  className="field"
                  disabled={busy}
                  maxLength={3000}
                  value={snippet}
                  onChange={(e) => setSnippet(e.target.value)}
                />
                {!!snippet && (
                  <button
                    className="btn"
                    onClick={() => setSnippet("")}
                    disabled={busy}
                  >
                    Убрать код
                  </button>
                )}
              </details>
              {context && (
                <details>
                  <summary style={{ cursor: "pointer" }}>
                    Что получит модель помимо вопроса ({context.length} из 8000
                    знаков)
                  </summary>
                  <pre
                    style={{
                      whiteSpace: "pre-wrap",
                      overflowWrap: "anywhere",
                      maxHeight: "16rem",
                      overflowY: "auto",
                    }}
                  >
                    {context}
                  </pre>
                </details>
              )}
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
                  disabled={!message.trim() || saving || loading || !ready}
                  onClick={send}
                >
                  Спросить
                </button>
              )}
            </>
          )}
          <p role="status">{busy ? "Наставник отвечает…" : notice}</p>
          {reply && <MarkdownText value={reply} />}
        </section>
        {models?.length === 0 && <OfflineGuide />}
        <section
          className={"panel stack " + css.history}
          aria-busy={loading}
          data-wide={models?.length === 0}
        >
          <div className="row">
            <History aria-hidden size={22} />
            <h2>История на устройстве</h2>
            {!!history?.messages.length && (
              <button
                className="btn"
                disabled={busy || loading}
                onClick={clear}
              >
                Очистить историю
              </button>
            )}
          </div>
          {historyError && (
            <div role="alert">
              {historyError}{" "}
              <button
                className="btn"
                disabled={loading || busy}
                onClick={() => void refresh()}
              >
                Повторить
              </button>
            </div>
          )}
          {loading && <p>Загружаем историю…</p>}
          {history && !history.messages.length && (
            <p>
              {remember
                ? "Сохранённых сообщений пока нет. После первого диалога здесь можно будет найти ответ или приложить его к новому вопросу."
                : "Сохранённых сообщений пока нет. Сохранение новых вопросов отключено."}
            </p>
          )}
          {history?.more && (
            <button
              className="btn"
              disabled={busy || loading}
              onClick={() => void refresh(history.messages[0]?.id)}
            >
              Показать более ранние сообщения
            </button>
          )}
          {!!history?.messages.length && (
            <label>
              Поиск в загруженной истории
              <input
                type="search"
                className="field"
                value={filter}
                maxLength={200}
                onChange={(e) => setFilter(e.target.value)}
              />
            </label>
          )}
          {!!history?.messages.length && !hits?.length && (
            <p>В загруженных сообщениях совпадений нет.</p>
          )}
          {hits?.map((entry) => (
            <article key={entry.id} className="stack">
              <div className="row">
                <strong>{entry.role === "user" ? "Ты" : entry.model}</strong>
                <time dateTime={entry.createdAt}>
                  {new Date(entry.createdAt).toLocaleString("ru-RU")}
                </time>
              </div>
              {entry.content &&
                (entry.role === "assistant" ? (
                  <MarkdownText value={entry.content} />
                ) : (
                  <p
                    style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
                  >
                    {entry.content}
                  </p>
                ))}
              {entry.status !== "complete" && (
                <p>
                  {entry.status === "error"
                    ? "Не удалось получить полный ответ."
                    : "Ответ не завершён."}
                </p>
              )}
              {model && entry.content && (
                <button
                  className="btn"
                  disabled={busy || loading}
                  onClick={() => {
                    select(entry);
                    document.getElementById("mentor-question")?.focus();
                  }}
                >
                  Приложить к вопросу
                </button>
              )}
            </article>
          ))}
        </section>
      </div>
    </div>
  );
}
