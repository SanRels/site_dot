"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  FilePlus2,
  FileText,
  Eye,
  LibraryBig,
  FilePenLine,
  Bold,
  CodeXml,
  List,
  Heading2,
} from "lucide-react";
import css from "./Desk.module.css";
import { projects } from "@/content/catalog";
import { api, reason } from "./Studio";
import { Heading, lessons, MarkdownText } from "./Learning";

type Note = { id: string; title: string; body: string };
type Target = { id: string; title: string; href: string };
const sources = () => [
  ...lessons.map(({ lesson, href }) => ({
    id: "lesson-" + lesson.id,
    title: lesson.title,
    href,
  })),
  ...projects.map((project) => ({
    id: "project-" + project.id,
    title: project.title,
    href: "/projects#" + project.id,
  })),
];

// Serialize writes per note so a slow response cannot undo a later edit.
const saving = new Map<string, Promise<Note>>();
function persist(note: Note) {
  const send = () => api<{ note: Note }>("notes", note).then((r) => r.note);
  const previous = saving.get(note.id);
  const request = previous ? previous.then(send, send) : send();
  saving.set(note.id, request);
  const clear = () => {
    if (saving.get(note.id) === request) saving.delete(note.id);
  };
  request.then(clear, clear);
  return request;
}
export function Notebook({ lessonId }: { lessonId?: string }) {
  const params = useSearchParams();
  const linked = lessonId
    ? "lesson-" + lessonId
    : (params.get("id") ??
      (params.get("lesson")
        ? "lesson-" + params.get("lesson")
        : params.get("project")
          ? "project-" + params.get("project")
          : ""));
  const target = sources().find((s) => s.id === linked);
  return (
    <Editor
      key={linked}
      embedded={!!lessonId}
      linked={linked}
      target={target}
    />
  );
}
function Editor({
  embedded,
  linked,
  target,
}: {
  embedded: boolean;
  linked: string;
  target?: Target;
}) {
  const [notes, list] = useState<Note[]>([]),
    [note, edit] = useState<Note>({ id: "", title: "", body: "" });
  const [ready, setReady] = useState(false),
    [busy, wait] = useState(false),
    [filter, setFilter] = useState(""),
    [status, info] = useState("");
  const current = useRef<Note | null>(null),
    timer = useRef<number | undefined>(undefined),
    revision = useRef(0);
  const save = useCallback(async () => {
    clearTimeout(timer.current);
    const draft = current.current;
    if (!draft) return true;
    if (!draft.title.trim() && !draft.body.trim()) {
      info("Напиши заголовок или текст заметки.");
      return false;
    }
    const version = revision.current;
    current.current = null;
    info("Сохраняем…");
    try {
      const saved = await persist(
        draft.title.trim() ? draft : { ...draft, title: "Без заголовка" },
      );
      list((old) => [saved, ...old.filter((n) => n.id !== saved.id)]);
      if (version === revision.current) info("Сохранено");
      return true;
    } catch (e) {
      if (version === revision.current) {
        current.current = draft;
        info(reason(e));
      }
      return false;
    }
  }, []);
  useEffect(() => {
    let stale = false;
    async function load() {
      await Promise.allSettled([...saving.values()]);
      const { notes } = await api<{ notes: Note[] }>("notes");
      if (stale) return;
      list(notes);
      edit(
        notes.find((n) => n.id === linked) ?? {
          id: target?.id ?? crypto.randomUUID(),
          title: target?.title ?? "",
          body: "",
        },
      );
      setReady(true);
    }
    load().catch((e) => info(reason(e)));
    const warn = (e: BeforeUnloadEvent) => {
      if (current.current || saving.size) {
        void save();
        e.preventDefault();
        e.returnValue = true;
      }
    };
    const flush = () => void save();
    const hide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", warn);
    return () => {
      stale = true;
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", warn);
      void save();
    };
  }, [linked, target?.title, target?.id, save]);
  function update(next: Note) {
    edit(next);
    current.current = next;
    revision.current++;
    info("Не сохранено");
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void save(), 800);
  }
  async function open(next: Note) {
    // The list holds the last saved copy, not the current edit.
    if (next.id === note.id) {
      textArea.current?.focus();
      return;
    }
    wait(true);
    try {
      // save() clears current before the HTTP response. Don't let a quick
      // switch back revive an older copy or swallow an in-flight error.
      const pending = saving.get(note.id);
      const saved = current.current
        ? await save()
        : !pending ||
          (await pending.then(
            () => true,
            () => false,
          ));
      if (!saved && !confirm("Заметка не сохранена. Отменить изменения?"))
        return;
      current.current = null;
      revision.current++;
      edit(next);
      info("");
    } finally {
      wait(false);
    }
  }
  async function remove() {
    if (!confirm("Удалить эту заметку?")) return;
    clearTimeout(timer.current);
    wait(true);
    try {
      await saving.get(note.id);
      await api("notes?id=" + note.id, undefined, "DELETE");
      current.current = null;
      revision.current++;
      list((old) => old.filter((n) => n.id !== note.id));
      edit({ id: crypto.randomUUID(), title: "", body: "" });
      info("Заметка удалена");
    } catch (e) {
      info(reason(e));
    } finally {
      wait(false);
    }
  }
  const source = sources().find((s) => s.id === note.id);
  const textArea = useRef<HTMLTextAreaElement>(null);
  const visibleNotes = notes.filter((n) =>
    (n.title + " " + n.body)
      .toLowerCase()
      .includes(filter.trim().toLowerCase()),
  );
  function format(prefix: string, suffix: string, line: boolean) {
    const target = textArea.current;
    if (!target || target.disabled) return;
    const start = target.selectionStart;
    const end = target.selectionEnd;
    const before = note.body.slice(0, start);
    const insert =
      line && before && !before.endsWith("\n") ? "\n" + prefix : prefix;
    const body =
      before +
      insert +
      note.body.slice(start, end) +
      suffix +
      note.body.slice(end);
    if (body.length > 30000) {
      info("Недостаточно места для разметки: максимум 30 000 знаков.");
      return;
    }
    update({ ...note, body });
    requestAnimationFrame(() => {
      if (target.isConnected) {
        target.focus();
        target.setSelectionRange(start + insert.length, end + insert.length);
      }
    });
  }
  return (
    <>
      {!embedded && (
        <Heading title="Заметки">
          Автосохранение через 0,8 секунды после ввода. Сохранить сразу:{" "}
          <kbd>Ctrl</kbd> + <kbd>S</kbd>.
        </Heading>
      )}
      <div className={embedded ? "stack" : "deskGrid"}>
        {!embedded && (
          <aside className="panel stack">
            <h2 className="row">
              <LibraryBig aria-hidden size={21} />
              Мои записи{" "}
              <small className="push">{ready ? notes.length : "…"}</small>
            </h2>
            <button
              className="btn primary"
              disabled={busy || !ready}
              onClick={() =>
                open({ id: crypto.randomUUID(), title: "", body: "" })
              }
            >
              <FilePlus2 aria-hidden size={17} />
              Новая заметка
            </button>
            <input
              className="field"
              placeholder="Поиск по заметкам"
              aria-label="Поиск по заметкам"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            {ready && !visibleNotes.length && (
              <p>
                {filter.trim()
                  ? "Нет совпадений. Попробуй другое слово."
                  : "Здесь появятся сохранённые заметки."}
              </p>
            )}
            {visibleNotes.map((n) => (
              <button
                key={n.id}
                className="btn"
                aria-pressed={n.id === note.id}
                disabled={busy}
                onClick={() => open(n)}
              >
                <FileText size={17} aria-hidden />
                <span>{n.title}</span>
              </button>
            ))}
          </aside>
        )}
        <div className={embedded ? "stack" : css.paper}>
          {source && !embedded && (
            <Link className="textlink" href={source.href}>
              К материалу: {source.title}
            </Link>
          )}
          <fieldset
            className={embedded ? "stack" : "panel stack"}
            disabled={busy || !ready}
            onKeyDown={(event) => {
              if ((event.ctrlKey || event.metaKey) && event.code === "KeyS") {
                event.preventDefault();
                void save();
              }
            }}
          >
            {!embedded && (
              <div className="row spread">
                <h2 className="row">
                  <FilePenLine size={20} aria-hidden />
                  Редактор
                </h2>
                <small>
                  {note.body.length.toLocaleString("ru-RU")} / 30 000
                </small>
              </div>
            )}
            <label>
              Заголовок
              <input
                className="field"
                maxLength={150}
                placeholder={embedded ? undefined : "Как назвать заметку?"}
                value={note.title}
                onChange={(e) => update({ ...note, title: e.target.value })}
              />
            </label>
            {!embedded && (
              <div
                className={css.format}
                role="group"
                aria-label="Разметка Markdown"
              >
                <button
                  type="button"
                  aria-label="Заголовок второго уровня"
                  title="Заголовок второго уровня"
                  onClick={() => format("## ", "", true)}
                >
                  <Heading2 size={18} />
                </button>
                <button
                  type="button"
                  aria-label="Полужирный"
                  title="Полужирный"
                  onClick={() => format("**", "**", false)}
                >
                  <Bold size={16} />
                </button>
                <button
                  type="button"
                  aria-label="Маркированный список"
                  title="Маркированный список"
                  onClick={() => format("- ", "", true)}
                >
                  <List size={18} />
                </button>
                <button
                  type="button"
                  aria-label="Блок кода"
                  title="Блок кода"
                  onClick={() => format("```\n", "\n```\n", true)}
                >
                  <CodeXml size={18} />
                </button>
                <small className="push">Markdown</small>
              </div>
            )}
            <label>
              Текст заметки
              <textarea
                className="field"
                ref={textArea}
                maxLength={30000}
                rows={embedded ? 7 : 12}
                value={note.body}
                onChange={(e) => update({ ...note, body: e.target.value })}
                placeholder="Запиши главное своими словами…"
              />
            </label>
            <div className="row">
              <button
                className="btn primary"
                disabled={!note.title.trim() && !note.body.trim()}
                onClick={save}
              >
                Сохранить
              </button>
              {!embedded && notes.some((n) => n.id === note.id) && (
                <button className="btn" onClick={remove}>
                  Удалить
                </button>
              )}
              <span role={embedded ? undefined : "status"} aria-live="polite">
                {status ||
                  (!ready
                    ? "Загружаем…"
                    : embedded
                      ? "Автосохранение включено"
                      : "")}
              </span>
            </div>
          </fieldset>
          {(note.body || !embedded) && (
            <div className={embedded ? "panel" : "panel " + css.preview}>
              {embedded ? (
                <div className="kicker">Предпросмотр</div>
              ) : (
                <h2 className="row">
                  <Eye aria-hidden size={20} />
                  Предпросмотр
                </h2>
              )}
              {note.body ? (
                <MarkdownText value={note.body} />
              ) : (
                <div className={css.empty}>
                  <p>
                    Начни писать в редакторе. Здесь сразу появится оформленный
                    текст.
                  </p>
                  <dl>
                    <dt>
                      <code>## Тема</code>
                    </dt>
                    <dd>Подзаголовок</dd>
                    <dt>
                      <code>**слово**</code>
                    </dt>
                    <dd>
                      <strong>Полужирный</strong>
                    </dd>
                    <dt>
                      <code>- пункт</code>
                    </dt>
                    <dd>Элемент списка</dd>
                    <dt>
                      <code>{"`код`"}</code>
                    </dt>
                    <dd>Фрагмент кода</dd>
                  </dl>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
