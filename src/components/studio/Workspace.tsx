"use client";
import {
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent,
} from "react";
import {
  Braces,
  BookOpen,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import type { Lesson, Track } from "@/content/catalog";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useDraft, SaveStatus } from "./Draft";
import { Notebook } from "./Notebook";
import { useAcademy } from "./Studio";

const Monaco = dynamic(() => import("../playground/Editor"), {
  ssr: false,
  loading: () => <p>Открываем редактор…</p>,
});
const clamp = (v: number) => Math.max(26, Math.min(55, Math.round(v)));
const panes = [
  { key: "road", name: "Маршрут", Icon: BookOpen },
  { key: "code", name: "Код", Icon: Braces },
  { key: "note", name: "Конспект", Icon: NotebookPen },
] as const;
function Scratchpad({ lesson, track }: { lesson: Lesson; track: Track }) {
  const initial = lesson.example?.code ?? "";
  const draft = useDraft(
    "scratch." + lesson.id,
    initial,
    (v) => typeof v === "string" && v.length <= 64000,
    () => localStorage.getItem("dev-academy.scratch." + lesson.id) ?? undefined,
  );
  const { value: code, ready, change } = draft;
  const [message, notify] = useState("");
  const language = lesson.example?.language ?? "plaintext";
  return (
    <section className="stack scratch" aria-label="Черновик урока">
      <div className="row spread">
        <strong>{language}</strong>
        <Link href="/settings" className="textlink">
          Настроить редактор
        </Link>
      </div>
      {ready && (
        <Monaco
          value={code}
          language={language === "bash" ? "shell" : language}
          onChange={(v) => change(v)}
        />
      )}
      <div className="row">
        <button
          disabled={!ready}
          className="btn"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              notify("Код скопирован.");
            } catch {
              notify("Выдели и скопируй код вручную.");
            }
          }}
        >
          Скопировать код
        </button>
        <button
          className="btn"
          disabled={code === initial}
          onClick={() => {
            if (confirm("Заменить черновик исходным примером?"))
              change(initial);
          }}
        >
          Вернуть пример
        </button>
      </div>
      <SaveStatus drafts={[draft]} />
      <p aria-live="polite">{message}</p>
      <p>
        Для запуска скопируй код в песочницу. Этот черновик не исполняется и не
        заменяет файлы песочницы.
      </p>
      <Link className="textlink" href={"/sandbox?track=" + track.id}>
        В песочницу
      </Link>
    </section>
  );
}

export function Workspace({
  lesson,
  track,
  road,
  children,
}: {
  lesson: Lesson;
  track: Track;
  road: ReactNode;
  children: ReactNode;
}) {
  const { settings, setPrefs, ready } = useAcademy();
  const [drag, resize] = useState<number | null>(null);
  const pane =
    settings.lessonPane === "code" || settings.lessonPane === "note"
      ? settings.lessonPane
      : "road";
  const parent = useRef<HTMLDivElement>(null);
  const primary = useRef<HTMLElement>(null);
  const secondary = useRef<HTMLElement>(null);
  const saved =
    typeof settings.lessonWidth === "number" ? clamp(settings.lessonWidth) : 32;
  const width = drag ?? saved;
  const collapsed = settings.collapsed === true;
  const showRoute = !collapsed && pane !== "road" && !settings.focus;
  useLayoutEffect(() => {
    if (!ready || collapsed) return;
    const list = pane === "road" ? primary.current : secondary.current;
    const current = list?.querySelector('.unit[aria-current="page"]');
    if (!list || !current) return;
    // Прокручиваем только маршрут. scrollIntoView сдвинул бы и сам урок, в том числе #task.
    const reveal = () => {
      if (!list.clientHeight) return;
      const item = current.getBoundingClientRect();
      const top = item.top - list.getBoundingClientRect().top - list.clientTop;
      if (top < 0 || top + item.height > list.clientHeight)
        list.scrollTop += top - (list.clientHeight - item.height) / 2;
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(list);
    observer.observe(current);
    return () => observer.disconnect();
  }, [ready, collapsed, pane, showRoute, lesson.id]);
  function position(event: PointerEvent) {
    const box = parent.current?.getBoundingClientRect();
    return box ? clamp((100 * (event.clientX - box.left)) / box.width) : saved;
  }
  function finish(value: number) {
    void setPrefs({ lessonWidth: value });
    resize(null);
  }
  return (
    <div className="workspace stack">
      <div className="row workspaceToolbar">
        <button
          className="tool"
          aria-expanded={!collapsed}
          aria-label={
            collapsed ? "Показать рабочую панель" : "Скрыть рабочую панель"
          }
          aria-controls="lessonPane"
          onClick={() => setPrefs({ collapsed: !collapsed })}
        >
          {collapsed ? (
            <PanelLeftOpen size={19} />
          ) : (
            <PanelLeftClose size={19} />
          )}
        </button>
        {panes.map(({ key, name, Icon }) => (
          <button
            className="btn"
            key={key}
            aria-pressed={!collapsed && pane === key}
            aria-controls="lessonPane"
            onClick={() => {
              void setPrefs({ collapsed: false, lessonPane: key });
            }}
          >
            <Icon size={16} />
            {name}
          </button>
        ))}
      </div>
      <div
        className="workspaceBody"
        data-collapsed={collapsed}
        ref={parent}
        style={{ "--panelWidth": width + "%" } as React.CSSProperties}
      >
        <aside
          ref={primary}
          id="lessonPane"
          hidden={collapsed}
          className="panel workPane"
          aria-label="Рабочая панель"
        >
          {pane === "road" ? (
            <>
              <h2>Маршрут</h2>
              {road}
            </>
          ) : pane === "code" ? (
            <Scratchpad lesson={lesson} track={track} />
          ) : (
            <Notebook lessonId={lesson.id} />
          )}
        </aside>
        {!collapsed && (
          <div
            role={ready ? "separator" : undefined}
            aria-hidden={!ready}
            aria-controls="lessonPane"
            className="splitHandle"
            aria-label="Ширина рабочей панели"
            aria-orientation="vertical"
            aria-valuenow={width}
            aria-valuetext={width + " %"}
            aria-valuemin={26}
            aria-valuemax={55}
            tabIndex={ready ? 0 : -1}
            title="Перетащи или используй клавиши ← и →. Двойной щелчок сбрасывает ширину."
            onPointerDown={(e) => {
              if (e.button === 0) {
                e.currentTarget.setPointerCapture(e.pointerId);
                e.preventDefault();
              }
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId))
                resize(position(e));
            }}
            onPointerUp={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
                finish(position(e));
              }
            }}
            onPointerCancel={() => resize(null)}
            onDoubleClick={() => finish(32)}
            onKeyDown={(e) => {
              const value = (
                {
                  ArrowLeft: width - 2,
                  ArrowRight: width + 2,
                  Home: 26,
                  End: 55,
                } as Record<string, number>
              )[e.key];
              if (typeof value === "number") {
                e.preventDefault();
                finish(clamp(value));
              }
            }}
          />
        )}
        {children}
      </div>
      {showRoute && (
        <nav
          ref={secondary}
          className="panel workPane workspaceRoute"
          aria-label="Маршрут курса"
        >
          <h2>Маршрут</h2>
          {road}
        </nav>
      )}
    </div>
  );
}
