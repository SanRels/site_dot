"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Cpu,
  CodeXml,
  Sparkles,
  ShieldCheck,
  Terminal,
  Unplug,
} from "lucide-react";
import css from "./mentor.module.css";
import { manualWorks } from "@/content/manuals";
import MentorSetup from "./MentorSetup";
import type { SetupState } from "./setup-protocol";
import { useSearchParams } from "next/navigation";
import { Heading, lessons } from "../studio/Learning";
import { api, reason, useAcademy } from "../studio/Studio";

import {
  ChatLog,
  Threads,
  labels,
  useConversation,
  type Topic,
  type Subject,
  type Scope,
  type Offer,
  type Entry,
} from "./Conversation";

type ModelStatus = {
  available: boolean;
  models: string[];
  reason?: "disabled" | "offline";
};
const presets = [
  ["Объяснить тему", "Объясни тему по шагам и приведи короткий пример."],
  [
    "Объяснить проще",
    "Перескажи проще: используй аналогию, а потом дай точное определение.",
  ],
  [
    "Подробный разбор",
    "Разбери моё решение по шагам и объясни, почему каждый шаг работает.",
  ],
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
    id: "frontend",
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
    id: "devops",
    label: "DevOps",
    icon: Terminal,
    issue: "Страница не открывается",
    check:
      "Раздели два случая. Код 404 означает, что сервер ответил, но ресурс не найден. При отказе в соединении ответа HTTP ещё нет. Сначала проверь адрес и порт.",
    question: "Что сравнить до и после остановки своего учебного сервера?",
    href: "/course/devops",
    action: "Открыть маршрут DevOps",
  },
] as const;

function OfflineGuide({ subject }: { subject: Subject }) {
  const options =
    subject === "general"
      ? guideCases
      : guideCases.filter((c) => c.id === subject);
  const [choice, setChoice] = useState(0);
  const topic = options[choice];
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
        {options.map(({ id, icon: Icon, label }, i) => (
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

function material(scope: Scope): Topic | undefined {
  const { trackId: track, lessonId } = scope;
  if (track === "general" || !lessonId) return;
  const work = manualWorks.find(
    (item) => item.track === track && item.id === lessonId,
  );
  if (work)
    return {
      track,
      lessonId,
      title: work.title,
      module: work.source.label + " · " + work.source.locator,
      task: [work.task, ...work.criteria].join("\n"),
      theory: [work.theory, work.example.code],
    };
  const lesson = lessons.find(
    (item) => item.track.id === track && item.lesson.id === lessonId,
  )?.lesson;
  if (lesson)
    return {
      track,
      lessonId,
      title: lesson.title,
      task: lesson.exercise.prompt,
      theory: [lesson.body, lesson.example?.code ?? ""],
    };
}

// Match only the current lesson. No index over notes, files or drafts.
function excerpt(topic: Topic, question: string) {
  const tokens = (value: string) =>
    new Set(value.toLocaleLowerCase("ru").match(/[\p{L}\d_+#-]{3,}/gu));
  const keys = tokens(question);
  const pieces =
    topic.theory
      ?.flatMap((line) => line.split(/\n\s*\n/))
      .filter(Boolean)
      .map((line) => ({
        line,
        score: [...tokens(line)].filter((t) => keys.has(t)).length,
      }))
      .sort((a, b) => b.score - a.score)
      .filter((piece, index) => index === 0 || piece.score > 0)
      .slice(0, 2)
      .map((p) => p.line.slice(0, 1200)) ?? [];
  return [
    labels[topic.track],
    topic.module,
    topic.title,
    topic.task?.slice(0, 1000),
    ...pieces,
  ]
    .filter(Boolean)
    .join("\n");
}

type PanelProps = {
  topic?: Topic;
  offer?: Offer;
  onBusy?: (busy: boolean) => void;
};
export default function MentorPanel({ topic, offer, onBusy }: PanelProps) {
  const query = useSearchParams();
  const work = manualWorks.find((item) => item.id === query.get("work"));
  const found = lessons.find((item) => item.lesson.id === query.get("lesson"));
  const target =
    topic ??
    (work
      ? material({ trackId: work.track, lessonId: work.id })
      : found
        ? material({ trackId: found.track.id, lessonId: found.lesson.id })
        : undefined);
  return (
    <Chat
      key={target?.track + ":" + (target?.lessonId ?? "")}
      topic={target}
      inline={!!topic}
      offer={offer}
      onBusy={onBusy}
    />
  );
}

function Chat({
  topic,
  offer,
  inline,
  onBusy,
}: PanelProps & { inline: boolean }) {
  const { settings, ready, setPrefs } = useAcademy();
  const fixed: Scope | undefined = topic
    ? { trackId: topic.track, lessonId: topic.lessonId ?? "" }
    : undefined;
  const chat = useConversation(fixed);
  const [subject, chooseTrack] = useState<Subject>("general");
  const scope: Scope = fixed ?? {
    trackId: chat.active?.trackId ?? subject,
    lessonId: chat.active?.lessonId ?? "",
  };
  const content = topic ?? chat.active?.topic ?? material(scope);
  const [setup, setSetup] = useState<SetupState | null>(null);
  const [running, setRunning] = useState(false);
  const [models, list] = useState<string[] | null>(null);
  const [checking, setChecking] = useState(false);
  const [connection, setConnection] = useState<ModelStatus["reason"]>();
  const [snippet, setSnippet] = useState("");
  const [message, ask] = useState("");
  const [pending, setPending] = useState("");
  const [reply, setReply] = useState("");
  const [notice, info] = useState("");
  const [busy, wait] = useState(false);
  const [saving, setSaving] = useState(false);
  const [includeLesson, attach] = useState(false);
  const [selected, pick] = useState("");
  const mode = settings.mentorMode === "deep" ? "deep" : "quick";
  const level =
    settings.mentorLevel === "intermediate" ? "intermediate" : "beginner";
  const chosen = [
    selected,
    chat.active?.model,
    settings.mentorModel,
    "qwen3.5:9b",
    "qwen3.5:4b",
  ].find(
    (name): name is string =>
      typeof name === "string" && !!models?.includes(name),
  );
  const model = chosen ?? models?.[0] ?? "";
  const contextWindow = [3072, 4096, 6144].includes(
    Number(settings.mentorWindow),
  )
    ? Number(settings.mentorWindow)
    : undefined;
  const remember = settings.mentorHistory !== false;
  const locked = !ready || checking || saving || busy || running;
  const controller = useRef<AbortController | null>(null);
  const compose = useRef<HTMLTextAreaElement>(null);
  const consumed = useRef<Offer | undefined>(undefined);
  const preview = [
    snippet.trim() ? "Выделенный фрагмент:\n" + snippet : "",
    includeLesson && content ? excerpt(content, message + " " + snippet) : "",
  ]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 8000);

  async function connect(check = false): Promise<string[]> {
    setChecking(true);
    try {
      const [state, status] = await Promise.all([
        api<SetupState>("mentor/setup" + (check ? "?check=1" : "")),
        api<ModelStatus>("mentor"),
      ]);
      setSetup(state);
      setConnection(status.reason);
      list(status.models);
      info("");
      return status.models;
    } catch (e) {
      setSetup(null);
      list([]);
      setConnection("offline");
      info(reason(e));
      return [];
    } finally {
      setChecking(false);
    }
  }
  useEffect(() => {
    const timer = setTimeout(() => void connect(), 0);
    return () => {
      clearTimeout(timer);
      controller.current?.abort();
    };
  }, []);
  useEffect(() => {
    onBusy?.(busy || running);
  }, [busy, running, onBusy]);
  useEffect(() => {
    if (!offer || offer === consumed.current || chat.loading || busy) return;
    const timer = setTimeout(() => {
      consumed.current = offer;
      setSnippet(offer.snippet.slice(0, 3000));
      ask(offer.prompt);
      attach(!!topic?.lessonId);
      info("Фрагмент добавлен. Проверь вложение и нажми «Спросить».");
      requestAnimationFrame(() => compose.current?.focus());
    }, 0);
    return () => clearTimeout(timer);
  }, [offer, topic?.lessonId, chat.loading, busy]);
  async function change(values: Record<string, string | boolean | number>) {
    setSaving(true);
    const ok = await setPrefs(values);
    info(
      ok
        ? ""
        : "Не удалось сохранить настройку. Проверь подключение к академии.",
    );
    setSaving(false);
    return ok;
  }
  async function enable(value: boolean) {
    if (await change({ localMentorEnabled: value })) await connect();
    else await setPrefs({ localMentorEnabled: setup?.enabled === true });
  }
  async function selectModel(name: string) {
    const ok = await change({ mentorModel: name });
    if (!ok) return false;
    pick(name);
    if (remember && chat.active && !chat.old)
      return chat.change("model", name, scope, "");
    return true;
  }
  function clear() {
    ask("");
    setSnippet("");
    attach(false);
    setPending("");
    setReply("");
    info("");
    pick("");
  }
  async function send(text: string, retry = false) {
    if (
      locked ||
      controller.current ||
      !model ||
      !text.trim() ||
      chat.loading ||
      chat.old
    )
      return;
    const abort = new AbortController();
    controller.current = abort;
    wait(true);
    setReply("");
    info("");
    setPending(text);
    let answer = "",
      saved: string | null = null;
    let status: Entry["status"] = "complete";
    try {
      const res = await fetch("/api/mentor", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          message: text,
          model,
          context: retry ? "" : preview,
          remember,
          mode,
          level,
          ...scope,
          sessionId: chat.active?.id,
          window: contextWindow,
          retry,
          transient: !remember
            ? chat.messages.messages
                .flatMap((m, i, entries) => {
                  const before = entries[i - 1];
                  return m.id < 0 &&
                    m.role === "assistant" &&
                    m.status === "complete" &&
                    before?.id < 0 &&
                    before.role === "user" &&
                    before.status === "complete"
                    ? [before, m]
                    : [];
                })
                .slice(-8)
                .map((m) => ({
                  role: m.role,
                  content: m.content.slice(0, 1400),
                }))
            : undefined,
        }),
        signal: abort.signal,
        cache: "no-store",
      });
      saved = res.headers.get("x-mentor-session");
      if (!res.ok || !res.body)
        throw Error((await res.json()).error || "Модель не ответила.");
      const stream = res.body.pipeThrough(new TextDecoderStream()).getReader();
      for (;;) {
        const { value, done } = await stream.read();
        if (done) break;
        answer += value;
        setReply(answer);
      }
      abort.signal.throwIfAborted();
      if (!answer.trim()) throw Error("Модель вернула пустой ответ.");
      if (!retry) {
        ask("");
        setSnippet("");
        attach(false);
      }
      info(
        (saved ? "Сохранено на устройстве." : "Запрос не сохранён в истории.") +
          (res.headers.get("x-mentor-context-cut") === "1"
            ? " Вложение сокращено: увеличь размер контекста или выдели меньше."
            : ""),
      );
    } catch (e) {
      status = abort.signal.aborted ? "interrupted" : "error";
      info(
        abort.signal.aborted
          ? "Ответ остановлен."
          : answer
            ? "Ответ прерван. Показан только полученный фрагмент."
            : reason(e),
      );
    } finally {
      try {
        if (saved) {
          await chat.refresh(saved);
          await chat.reload(chat.filter);
        } else if (answer || status === "interrupted") {
          const stamp = new Date().toISOString();
          chat.display((prev) => ({
            ...prev,
            messages: [
              ...prev.messages,
              {
                role: "user",
                status: "complete",
                content: text,
                createdAt: stamp,
                id: -prev.messages.length - 10,
                model,
              },
              {
                role: "assistant",
                status,
                content: answer,
                createdAt: stamp,
                id: -prev.messages.length - 11,
                model,
              },
            ],
          }));
        } else if (remember) {
          await chat.reload(chat.filter);
          if (chat.active) await chat.refresh(chat.active.id);
        }
      } catch (e) {
        chat.warn(reason(e));
      }
      setReply("");
      setPending("");
      controller.current = null;
      wait(false);
    }
  }
  const log = (
    <ChatLog
      chat={chat}
      busy={busy}
      pending={pending}
      reply={reply}
      retry={(text) => void send(text, true)}
      locked={locked || !model || chat.loading || !!message.trim()}
    />
  );
  const threads = (
    <Threads
      chat={chat}
      scope={scope}
      model={model}
      locked={locked}
      remember={remember}
      clear={clear}
      onTrack={fixed ? undefined : chooseTrack}
      inline={inline}
    />
  );
  return (
    <div className={css.frame} data-inline={inline}>
      {!inline && (
        <Heading title="Локальный наставник">
          Один разговор на каждую тему. Отвечает модель на твоём компьютере, а
          не облачная служба. Проверяй выводы на практике.
        </Heading>
      )}
      <div className={css.layout}>
        {!inline && <aside className={"panel " + css.library}>{threads}</aside>}
        <section
          className={"panel stack " + css.connection}
          aria-label="Подключение и диалог"
        >
          <div className={css.eyebrow}>
            <Sparkles size={18} aria-hidden />
            {labels[scope.trackId]}
            {content && " / " + content.title}
          </div>
          {inline && (
            <details className={css.disclosure}>
              <summary>Разговоры по теме</summary>
              {threads}
            </details>
          )}
          <h2>
            {chat.old
              ? "Архив до разделения чатов"
              : (chat.active?.title ?? "С чего начнём?")}
          </h2>
          {chat.old && (
            <p>
              История без привязки к темам доступна только для чтения. Её
              сообщения не передаются модели.
            </p>
          )}
          <MentorSetup
            setup={setup}
            models={models ?? []}
            model={model}
            locked={!ready || busy || saving || checking}
            running={running}
            setRunning={setRunning}
            probe={connect}
            enable={enable}
            choose={selectModel}
          />
          {models === null ? (
            <p role="status">Проверяем подключение…</p>
          ) : !models.length ? (
            <>
              <div className={css.offline}>
                <span className={css.sign}>
                  <Unplug aria-hidden size={24} />
                </span>
                <div>
                  <h3>
                    {connection === "disabled"
                      ? "Наставник выключен"
                      : connection === "offline"
                        ? "Нет связи с Ollama"
                        : "Пока нет установленных моделей"}
                  </h3>
                  <small>
                    {connection === "disabled"
                      ? "Список моделей не запрашивался"
                      : connection === "offline"
                        ? "Список моделей недоступен"
                        : "Нет доступной модели"}
                  </small>
                </div>
              </div>
              <p role="status">
                {connection === "disabled"
                  ? "Разреши подключение к локальной службе в мастере выше."
                  : connection === "offline"
                    ? "Проверь, что служба работает на 127.0.0.1:11434."
                    : "Служба отвечает. Выбери модель в настройке Ollama и подтверди загрузку."}{" "}
                Уроки и история остаются доступны.
              </p>
              <button
                type="button"
                className="btn"
                disabled={locked}
                onClick={() => void connect()}
              >
                {checking ? "Проверяем подключение…" : "Проверить подключение"}
              </button>
              {log}
            </>
          ) : (
            <>
              <div className="row">
                <strong className={css.connected}>
                  <ShieldCheck aria-hidden size={17} />
                  Ollama подключена
                </strong>
                <button
                  className="textlink"
                  disabled={locked}
                  onClick={() => void connect()}
                >
                  Проверить подключение
                </button>
              </div>
              <div
                className={css.chips}
                role="group"
                aria-label="Локальные модели"
              >
                {models.map((m) => (
                  <button
                    type="button"
                    key={m}
                    disabled={locked}
                    aria-pressed={model === m}
                    onClick={() => void selectModel(m)}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <div className={css.options}>
                {(
                  [
                    [
                      "Уровень знаний",
                      "mentorLevel",
                      level,
                      [
                        ["beginner", "С нуля"],
                        ["intermediate", "Есть опыт"],
                      ],
                    ],
                    [
                      "Режим ответа",
                      "mentorMode",
                      mode,
                      [
                        ["quick", "Быстрый"],
                        ["deep", "Углублённый"],
                      ],
                    ],
                  ] as const
                ).map(([label, key, value, items]) => (
                  <div
                    className={css.chips}
                    role="group"
                    key={key}
                    aria-label={label}
                  >
                    {items.map(([id, text]) => (
                      <button
                        key={id}
                        type="button"
                        disabled={locked}
                        aria-pressed={id === value}
                        onClick={() => void change({ [key]: id })}
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
              <details className={css.disclosure}>
                <summary>Память модели · {contextWindow ?? "авто"}</summary>
                <p>
                  Размер контекста ограничивает объём истории и вложений в одном
                  запросе. Числа обозначают токены, то есть части слов. Большое
                  окно расходует больше памяти. На диске история остаётся целой.
                </p>
                <div
                  className={css.chips}
                  role="group"
                  aria-label="Размер контекста"
                >
                  {[0, 3072, 4096, 6144].map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={n === (contextWindow ?? 0)}
                      disabled={locked}
                      onClick={() => void change({ mentorWindow: n })}
                    >
                      {n || "Авто"}
                    </button>
                  ))}
                </div>
                <p>
                  {mode === "quick"
                    ? "В быстром режиме Qwen3.5 отвечает без длительного рассуждения. Другие модели используют свои настройки."
                    : "Подробный разбор может занять больше времени и памяти."}
                </p>
              </details>
              {log}
            </>
          )}
          {!chat.old && (
            <>
              <div className={css.composer}>
                {content?.lessonId && (
                  <label className="row">
                    <input
                      type="checkbox"
                      checked={includeLesson}
                      disabled={busy}
                      onChange={(e) => attach(e.target.checked)}
                    />
                    Приложить условие работы и фрагменты урока «{content.title}
                    ». Черновики не читаются.
                  </label>
                )}
                <details className={css.disclosure}>
                  <summary>Как помочь?</summary>
                  <div
                    className={css.chips}
                    role="group"
                    aria-label="Шаблоны вопросов"
                  >
                    {presets.map(([label, question]) => (
                      <button
                        type="button"
                        key={label}
                        disabled={busy || !!message.trim()}
                        onClick={() => {
                          ask(question);
                          compose.current?.focus();
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </details>
                <details className={css.disclosure}>
                  <summary>
                    {snippet
                      ? "Фрагмент приложен · " + snippet.length + " знаков"
                      : "Приложить код или текст ошибки"}
                  </summary>
                  <p>
                    Убери ключи и личные данные. Вложение не хранится отдельно,
                    но модель может процитировать его в ответе.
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
                </details>
                {!!snippet && (
                  <div className={css.attachment}>
                    <pre className={css.preview}>{snippet}</pre>
                    <button
                      type="button"
                      className="textlink"
                      disabled={busy}
                      onClick={() => setSnippet("")}
                    >
                      Убрать фрагмент
                    </button>
                  </div>
                )}
                {preview && (
                  <details className={css.disclosure}>
                    <summary>Проверить вложение перед отправкой</summary>
                    <pre className={css.preview}>{preview}</pre>
                  </details>
                )}
                <textarea
                  ref={compose}
                  aria-label="Вопрос или фрагмент кода"
                  id="mentor-question"
                  rows={3}
                  className="field"
                  disabled={busy}
                  maxLength={3000}
                  placeholder="Задай вопрос…  Ctrl + Enter — отправить"
                  value={message}
                  onChange={(e) => ask(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                      e.preventDefault();
                      void send(message);
                    }
                  }}
                />
                <div className="row spread">
                  <small>
                    Передаются вопрос, выбранное вложение и недавние реплики
                    этого чата.
                  </small>
                  {busy ? (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => controller.current?.abort()}
                    >
                      Остановить
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn primary"
                      disabled={
                        !message.trim() || locked || chat.loading || !model
                      }
                      onClick={() => void send(message)}
                    >
                      Спросить
                    </button>
                  )}
                </div>
              </div>
              <p role="status">
                {busy
                  ? reply
                    ? "Наставник отвечает…"
                    : "Ждём первый фрагмент. При первом запуске Ollama загружает модель в память…"
                  : notice}
              </p>
            </>
          )}
          <label className={"row " + css.toggle}>
            <input
              type="checkbox"
              checked={remember}
              disabled={locked || chat.loading}
              onChange={(e) => void change({ mentorHistory: e.target.checked })}
            />
            Сохранять новые вопросы и ответы на этом устройстве
          </label>
          {!remember && (
            <small>
              Новые сообщения исчезнут при выходе из разговора. Выбери «Новый
              чат» для беседы без старых реплик.
            </small>
          )}
          {models?.length === 0 && !chat.old && (
            <OfflineGuide key={scope.trackId} subject={scope.trackId} />
          )}
        </section>
      </div>
    </div>
  );
}
