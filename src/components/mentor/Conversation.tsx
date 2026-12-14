"use client";
import {
  useState,
  useRef,
  useEffect,
  type ReactNode,
  Children,
  isValidElement,
} from "react";
import Markdown from "react-markdown";
import {
  ArrowDown,
  Check,
  Copy,
  Search,
  Trash2,
  PencilLine,
  Plus,
} from "lucide-react";
import css from "./mentor.module.css";
import { api, reason } from "../studio/Studio";

export type Subject = "cpp" | "frontend" | "devops" | "general";
export const labels = {
  cpp: "C++",
  frontend: "Фронтенд",
  devops: "DevOps",
  general: "Без привязки",
};
export type Topic = {
  track: Exclude<Subject, "general">;
  lessonId?: string;
  title: string;
  module?: string;
  task?: string;
  theory?: string[];
};
export type Offer = { snippet: string; prompt: string };
export type Scope = { trackId: Subject; lessonId: string };
export type Session = Scope & {
  topic?: Topic;
  id: string;
  model: string;
  title: string;
  createdAt: string;
  updatedAt: string;
};
export type Entry = {
  id: number;
  role: "user" | "assistant";
  content: string;
  model: string;
  createdAt: string;
  status: "complete" | "error" | "interrupted" | "streaming";
};
export type Messages = { messages: Entry[]; more: boolean };
type Conversation = Messages & { session: Session };
type Directory = { sessions: Session[]; more: boolean };
export function scopeParams(scope?: Scope) {
  return scope ? new URLSearchParams(scope).toString() : "";
}

export function useConversation(fixed?: Scope) {
  const scope = scopeParams(fixed);
  const [active, setActive] = useState<Session | null>(null);
  const [old, archive] = useState(false);
  const [archived, hasArchive] = useState(false);
  const [messages, display] = useState<Messages>({ messages: [], more: false });
  const [directory, list] = useState<Directory>({ sessions: [], more: false });
  const [filter, search] = useState("");
  const [loading, reading] = useState(true);
  const [problem, warn] = useState("");
  const revision = useRef(0);
  const directoryRevision = useRef(0);
  async function reload(q = "", offset = 0) {
    const n = ++directoryRevision.current;
    const result = await api<Directory>(
      "mentor/sessions?" +
        scope +
        "&offset=" +
        offset +
        "&q=" +
        encodeURIComponent(q),
    );
    if (n === directoryRevision.current)
      list((prev) =>
        offset
          ? {
              sessions: [...prev.sessions, ...result.sessions],
              more: result.more,
            }
          : result,
      );
    return result;
  }
  async function refresh(id: string, opened = false) {
    const n = ++revision.current;
    reading(true);
    warn("");
    try {
      const result = opened
        ? await api<Conversation>("mentor/sessions", {
            action: "open",
            id,
            ...fixed,
          })
        : await api<Conversation>("mentor/sessions?" + scope + "&id=" + id);
      if (n !== revision.current) return;
      setActive(result.session);
      archive(false);
      display(result);
      if (opened) await reload(filter);
    } catch (e) {
      if (n === revision.current) warn(reason(e));
    } finally {
      if (n === revision.current) reading(false);
    }
  }
  useEffect(() => {
    const currentRevision = revision,
      currentDirectory = directoryRevision;
    let stale = false;
    const timer = setTimeout(async () => {
      try {
        const result = await reload();
        if (stale) return;
        const first = result.sessions[0];
        if (first) await refresh(first.id);
        if (!scope && !stale) {
          const old = await api<Messages>("mentor-history");
          if (!stale) hasArchive(old.messages.length > 0);
        }
      } catch (e) {
        if (!stale) warn(reason(e));
      } finally {
        if (!stale) reading(false);
      }
    }, 0);
    return () => {
      stale = true;
      clearTimeout(timer);
      currentRevision.current++;
      currentDirectory.current++;
    };
    // Sessions are initialized once per route, never when the composer changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope]);
  async function openArchive() {
    reading(true);
    warn("");
    try {
      const rows = await api<Messages>("mentor-history");
      setActive(null);
      archive(true);
      display(rows);
    } catch (e) {
      warn(reason(e));
    } finally {
      reading(false);
    }
  }
  async function previous() {
    const before = messages.messages[0]?.id;
    if (!before || (!active && !old)) return;
    reading(true);
    try {
      const page = await api<Messages>(
        old
          ? "mentor-history?before=" + before
          : "mentor/sessions?id=" +
              active!.id +
              "&before=" +
              before +
              "&" +
              scope,
      );
      display((prev) => ({
        messages: [...page.messages, ...prev.messages],
        more: page.more,
      }));
    } catch (e) {
      warn(reason(e));
    } finally {
      reading(false);
    }
  }
  function reset() {
    ++revision.current;
    setActive(null);
    archive(false);
    display({ messages: [], more: false });
    warn("");
  }
  async function change(
    action: "create" | "rename" | "delete" | "model",
    model: string,
    scope: Scope,
    title: string,
  ) {
    reading(true);
    warn("");
    try {
      if (action === "delete") {
        if (
          !confirm(
            (old
              ? "Удалить архив старых сообщений?"
              : "Удалить этот диалог и его сообщения?") +
              " В старых резервных копиях они останутся.",
          )
        )
          return false;
        if (old) {
          await api("mentor-history", { confirm: true }, "DELETE");
          hasArchive(false);
        } else
          await api(
            "mentor/sessions",
            { id: active?.id, confirm: true, ...scope },
            "DELETE",
          );
        reset();
      } else {
        const result = await api<{ session: Session }>("mentor/sessions", {
          action,
          id: active?.id,
          title,
          model,
          ...scope,
        });
        if (action === "create") reset();
        setActive(result.session);
      }
      search("");
      await reload();
      return true;
    } catch (e) {
      warn(reason(e));
      return false;
    } finally {
      reading(false);
    }
  }
  async function find(value: string, offset = 0) {
    search(value);
    try {
      await reload(value, offset);
    } catch (e) {
      warn(reason(e));
    }
  }
  return {
    active,
    old,
    archived,
    loading,
    problem,
    messages,
    directory,
    filter,
    find,
    refresh,
    openArchive,
    previous,
    change,
    reload,
    reset,
    display,
    warn,
  };
}

export function Threads({
  chat,
  scope,
  model,
  locked,
  remember,
  clear,
  onTrack,
  inline,
}: {
  chat: ReturnType<typeof useConversation>;
  scope: Scope;
  model: string;
  locked: boolean;
  remember: boolean;
  clear: () => void;
  onTrack?: (id: Subject) => void;
  inline: boolean;
}) {
  const [edit, rename] = useState(false),
    [title, name] = useState("");
  const disabled = locked || chat.loading;
  return (
    <section
      className={css.threads}
      aria-label="История на устройстве"
      aria-busy={chat.loading}
    >
      <div className="row spread">
        <strong>Разговоры</strong>
        <button
          type="button"
          className="btn"
          disabled={disabled}
          onClick={async () => {
            if (remember) {
              if (await chat.change("create", model, scope, "Новый разговор")) {
                clear();
                rename(false);
              }
            } else {
              chat.reset();
              clear();
              rename(false);
            }
          }}
        >
          <Plus aria-hidden size={16} />
          Новый чат
        </button>
      </div>
      {onTrack && (
        <div
          className={css.chips}
          role="group"
          aria-label="Тема нового разговора"
        >
          {(Object.keys(labels) as Subject[]).map((id) => (
            <button
              type="button"
              key={id}
              disabled={disabled}
              aria-pressed={scope.trackId === id && !scope.lessonId}
              onClick={() => {
                chat.reset();
                clear();
                rename(false);
                onTrack(id);
              }}
            >
              {labels[id]}
            </button>
          ))}
        </div>
      )}
      <label className={css.find}>
        <Search size={16} aria-hidden />
        <input
          className="field"
          placeholder="Поиск по чатам"
          type="search"
          aria-label="Поиск по чатам"
          disabled={locked || chat.loading}
          maxLength={120}
          value={chat.filter}
          onChange={(e) => void chat.find(e.currentTarget.value)}
        />
      </label>
      <div className={css.threadList}>
        {!chat.directory.sessions.length && !chat.loading && (
          <p>
            {chat.filter ? "Совпадений нет." : "Пока нет сохранённых чатов."}
          </p>
        )}
        {chat.directory.sessions.map((s) => (
          <button
            type="button"
            key={s.id}
            aria-pressed={chat.active?.id === s.id}
            disabled={disabled}
            onClick={async () => {
              if (s.id !== chat.active?.id) {
                clear();
                rename(false);
                await chat.refresh(s.id, true);
              }
            }}
          >
            <strong>{s.title}</strong>
            <small>
              {labels[s.trackId]} ·{" "}
              {new Date(s.updatedAt).toLocaleDateString("ru-RU")}
            </small>
          </button>
        ))}
        {chat.directory.more && (
          <button
            type="button"
            className="textlink"
            disabled={disabled}
            onClick={() =>
              void chat.find(chat.filter, chat.directory.sessions.length)
            }
          >
            Показать ещё
          </button>
        )}
        {chat.archived && (
          <button
            type="button"
            aria-pressed={chat.old}
            disabled={disabled}
            onClick={() => {
              clear();
              rename(false);
              void chat.openArchive();
            }}
          >
            Архив до разделения чатов
          </button>
        )}
      </div>
      {edit && chat.active ? (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await chat.change("rename", model, scope, title)) rename(false);
          }}
        >
          <input
            className="field"
            maxLength={100}
            value={title}
            aria-label="Название чата"
            onChange={(e) => name(e.target.value)}
          />
          <div className="row">
            <button className="btn" disabled={!title.trim() || disabled}>
              Сохранить название
            </button>
            <button type="button" className="btn" onClick={() => rename(false)}>
              Отмена
            </button>
          </div>
        </form>
      ) : (
        <div className="row">
          {chat.active && (
            <button
              className="textlink"
              type="button"
              disabled={disabled}
              onClick={() => {
                name(chat.active!.title);
                rename(true);
              }}
            >
              <PencilLine aria-hidden size={15} />
              Переименовать
            </button>
          )}
          {(chat.active || chat.old) && (
            <button
              className="textlink"
              type="button"
              disabled={disabled}
              onClick={async () => {
                if (await chat.change("delete", model, scope, "")) clear();
              }}
            >
              <Trash2 aria-hidden size={15} />
              {chat.old ? "Удалить архив" : "Удалить чат"}
            </button>
          )}
        </div>
      )}
      {inline && <small>Только разговоры по этому занятию.</small>}
      {chat.problem && <p role="alert">{chat.problem}</p>}
    </section>
  );
}

function CodeSample({ children }: { children?: ReactNode }) {
  const child = Children.toArray(children)[0];
  const props = isValidElement<{ children?: ReactNode; className?: string }>(
    child,
  )
    ? child.props
    : null;
  const value =
    typeof props?.children === "string"
      ? props.children.replace(/\n$/, "")
      : "";
  const [copied, result] = useState("");
  if (!value) return <pre>{children}</pre>;
  const language = props?.className?.split("language-")[1]?.slice(0, 30);
  const pieces = value.split(
    /(\/\/[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\b(?:if|elif|then|fi|else|let|const|for|while|return|class|function|echo|int|void|auto|include|bool|nullptr|true|false|kubectl|docker|git|FROM|RUN|COPY|CMD)\b|\b\d+(?:\.\d+)?\b)/g,
  );
  return (
    <div className={css.code}>
      <div className="row spread">
        <span>{language || "Код"}</span>
        <button
          type="button"
          aria-label="Скопировать фрагмент кода"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              result("Скопировано");
            } catch {
              result("Выдели и скопируй вручную");
            }
          }}
        >
          {copied === "Скопировано" ? <Check size={16} /> : <Copy size={16} />}{" "}
          {copied || "Копировать"}
        </button>
      </div>
      <pre>
        <code>
          {pieces.map((word, i) =>
            i % 2 === 0 ? (
              word
            ) : (
              <span
                key={i}
                style={{
                  color: /^["']/.test(word)
                    ? "#85e8c1"
                    : /^\d/.test(word)
                      ? "#ffd388"
                      : word.startsWith("//")
                        ? "#9eaeca"
                        : "#c6acff",
                }}
              >
                {word}
              </span>
            ),
          )}
        </code>
      </pre>
    </div>
  );
}
export function ChatLog({
  chat,
  busy,
  reply,
  pending,
  retry,
  locked,
}: {
  chat: ReturnType<typeof useConversation>;
  busy: boolean;
  reply: string;
  pending: string;
  retry: (text: string) => void;
  locked: boolean;
}) {
  const log = useRef<HTMLDivElement>(null);
  const auto = useRef(true);
  const [below, setBelow] = useState(false);
  const items = chat.messages.messages;
  const last = items.findLast((m) => m.role === "user");
  useEffect(() => {
    const el = log.current;
    if (el && auto.current) el.scrollTop = el.scrollHeight;
  }, [reply, items, pending]);
  useEffect(() => {
    auto.current = true;
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chat.active?.id]);
  if (!items.length && !pending && !reply) return null;
  return (
    <div className={css.logBox}>
      <div
        aria-label="Сообщения разговора"
        role="region"
        className={css.log}
        ref={log}
        tabIndex={0}
        onScroll={(e) => {
          const el = e.currentTarget;
          auto.current = el.scrollHeight - el.scrollTop - el.clientHeight < 35;
          setBelow(!auto.current);
        }}
      >
        {chat.messages.more && (
          <button
            type="button"
            className="textlink"
            disabled={chat.loading || busy}
            onClick={async () => {
              const el = log.current;
              if (!el) return;
              auto.current = false;
              const h = el.scrollHeight;
              await chat.previous();
              requestAnimationFrame(
                () => (el.scrollTop += el.scrollHeight - h),
              );
            }}
          >
            Ранее в разговоре
          </button>
        )}
        {[
          ...items,
          ...(pending
            ? [
                {
                  id: -1,
                  role: "user",
                  content: pending,
                  status: "complete",
                  model: "",
                  createdAt: "",
                },
              ]
            : []),
          ...(reply
            ? [
                {
                  id: -2,
                  role: "assistant",
                  content: reply,
                  status: busy ? "streaming" : "interrupted",
                  model: "Наставник",
                  createdAt: "",
                },
              ]
            : []),
        ].map((item) => (
          <article key={item.id} className={css.bubble} data-role={item.role}>
            <div className="row spread">
              <strong>{item.role === "user" ? "Ты" : item.model}</strong>
              {item.createdAt && (
                <time dateTime={item.createdAt}>
                  {new Date(item.createdAt).toLocaleString("ru-RU")}
                </time>
              )}
            </div>
            {item.role === "assistant" ? (
              <div className="prose">
                <Markdown
                  skipHtml
                  components={{
                    a: ({ children }) => <span>{children}</span>,
                    img: () => null,
                    pre: CodeSample,
                  }}
                >
                  {item.content}
                </Markdown>
              </div>
            ) : (
              <p style={{ whiteSpace: "pre-wrap" }}>{item.content}</p>
            )}
            {item.status === "error" && <p>Ошибка получения ответа.</p>}
            {item.status === "interrupted" && <p>Ответ прерван.</p>}
          </article>
        ))}
        {!chat.old && last && !busy && (
          <button
            type="button"
            className="textlink"
            disabled={locked}
            onClick={() => retry(last.content)}
          >
            Повторить ответ
          </button>
        )}
      </div>
      {below && (
        <button
          className={"btn " + css.bottom}
          type="button"
          aria-label="В конец разговора"
          onClick={() => {
            auto.current = true;
            const el = log.current;
            if (el) el.scrollTop = el.scrollHeight;
          }}
        >
          <ArrowDown size={16} />
        </button>
      )}
    </div>
  );
}
