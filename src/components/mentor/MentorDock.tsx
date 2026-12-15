"use client";
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type CSSProperties,
} from "react";
import {
  Sparkles,
  Minimize2,
  Maximize2,
  PanelRightClose,
  X,
} from "lucide-react";
import { useAcademy } from "../studio/Studio";
import MentorPanel from "./MentorPanel";
import { type Topic, type Offer } from "./Conversation";
import css from "./dock.module.css";

const study = [
  ["Спросить наставника", "Объясни, что здесь происходит и почему."],
  ["Объяснить проще", "Объясни выделенный фрагмент более простыми словами."],
  [
    "Привести пример",
    "Покажи небольшой практический пример к выделенному тексту.",
  ],
  [
    "Объяснить термин",
    "Дай определение выделенного термина и приведи аналогию.",
  ],
  [
    "Разобрать подробнее",
    "Разбери выделенное по шагам и задай вопрос для самопроверки.",
  ],
];
const coding = [
  [
    "Объяснить выделенный код",
    "Объясни выделенный код построчно, ничего не меняя.",
  ],
  ["Найти ошибку", "Где в этом фрагменте ошибка? Покажи, как её локализовать."],
  [
    "Объяснить сообщение компилятора",
    "Объясни сообщение компилятора и подскажи первый шаг диагностики.",
  ],
  ["Дать подсказку", "Подскажи только следующий шаг без готового решения."],
  [
    "Объяснить результат выполнения",
    "Помоги понять этот вывод. Не придумывай недостающий код.",
  ],
  [
    "Помочь понять команду терминала",
    "Объясни команду и каждый аргумент. Укажи возможные риски.",
  ],
];
type SelectionMenu = {
  scope: string;
  text: string;
  x: number;
  y: number;
  code: boolean;
};
type Request = { scope: string; offer?: Offer; visible: boolean };

export default function MentorDock({
  children,
  ...topic
}: Topic & { children: ReactNode }) {
  const scope = topic.track + ":" + (topic.lessonId ?? "");
  const { settings, setPrefs } = useAcademy();
  const [request, open] = useState<Request | null>(null);
  const [full, expand] = useState(false);
  const [menu, pop] = useState<SelectionMenu | null>(null);
  const [busy, working] = useState(false);
  const [resizing, move] = useState<number | null>(null);
  const hydrated = useRef("");
  const reading = useRef<HTMLDivElement>(null),
    toggle = useRef<HTMLButtonElement>(null);
  const aside = useRef<HTMLElement>(null),
    actions = useRef<HTMLDivElement>(null);
  const active = request?.scope === scope ? request : null;
  const isVisible = active?.visible === true;
  const expanded = isVisible && full;
  const width =
    resizing ??
    Math.max(330, Math.min(700, Number(settings.mentorPanelWidth) || 416));
  const chosen = menu?.scope === scope ? menu : null;

  useEffect(() => {
    const region = reading.current;
    if (!region) return;
    function show(value: string, x: number, y: number, code: boolean) {
      if (!value.trim()) {
        pop(null);
        return;
      }
      const h = code ? 340 : 295;
      pop({
        scope,
        text: value.slice(0, 3000),
        code,
        x: Math.max(12, Math.min(window.innerWidth - 312, x)),
        y: Math.max(12, Math.min(window.innerHeight - h, y + 8)),
      });
    }
    function select(e?: Event) {
      const el = e?.target ?? region;
      if (!(el instanceof Element) || !region || el.closest(".monaco-editor"))
        return;
      if (el instanceof HTMLTextAreaElement) {
        if (
          !el.hasAttribute("data-editor-mode") &&
          !el.closest("[data-mentor-code]")
        )
          return;
        const r = el.getBoundingClientRect();
        show(
          el.value.substring(el.selectionStart, el.selectionEnd),
          r.x,
          r.y + 32,
          true,
        );
        return;
      }
      const sel = window.getSelection();
      if (
        !sel ||
        sel.isCollapsed ||
        !sel.rangeCount ||
        !region.contains(sel.anchorNode) ||
        !region.contains(sel.focusNode)
      )
        return;
      const range = sel.getRangeAt(0),
        bounds = range.getBoundingClientRect();
      const start = range.startContainer;
      const code = !!(
        start instanceof Element ? start : start.parentElement
      )?.closest("pre,code,[data-mentor-code]");
      show(sel.toString(), bounds.left, bounds.bottom, code);
    }
    function monaco(e: Event) {
      if (
        !(e instanceof CustomEvent) ||
        !(e.target instanceof Element) ||
        typeof e.detail !== "string"
      )
        return;
      const r = e.target.getBoundingClientRect();
      show(e.detail, r.left + 24, r.top + 58, true);
    }
    function dismiss(e: Event) {
      if (e.target instanceof Node && actions.current?.contains(e.target))
        return;
      pop(null);
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (actions.current) pop(null);
        else if (expanded) expand(false);
      }
    }
    region.addEventListener("mouseup", select);
    // Hydration can finish while a reader is selecting server-rendered text.
    // Recover that local selection, never an unrelated one elsewhere.
    region.dataset.mentorReady = "true";
    if (hydrated.current !== scope && !window.getSelection()?.isCollapsed)
      select();
    hydrated.current = scope;
    region.addEventListener("keyup", select);
    region.addEventListener("mentor-selection", monaco);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", key);
    window.addEventListener("resize", dismiss);
    return () => {
      delete region.dataset.mentorReady;
      region.removeEventListener("mouseup", select);
      region.removeEventListener("keyup", select);
      region.removeEventListener("mentor-selection", monaco);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", key);
      window.removeEventListener("resize", dismiss);
    };
  }, [scope, expanded]);

  function reveal(offer?: Offer) {
    open({ scope, offer, visible: true });
    pop(null);
    if (!isVisible) expand(false);
    requestAnimationFrame(() => aside.current?.focus({ preventScroll: true }));
  }
  function collapse() {
    expand(false);
    open({ scope, visible: false, offer: active?.offer });
    toggle.current?.focus({ preventScroll: true });
  }
  function persist(n: number) {
    move(null);
    void setPrefs({ mentorPanelWidth: n });
  }
  return (
    <div
      className={css.mount}
      style={{ "--mentor-size": width + "px" } as CSSProperties}
    >
      <div className={css.toolbar}>
        <button
          ref={toggle}
          type="button"
          className={"btn " + css.toggle}
          aria-expanded={isVisible}
          aria-controls={active ? "mentor-dock" : undefined}
          aria-label={isVisible ? "Свернуть наставника" : "Открыть наставника"}
          onClick={() => (isVisible ? collapse() : reveal(active?.offer))}
        >
          <Sparkles aria-hidden size={16} />
          Наставник{active && busy ? " · отвечает…" : ""}
        </button>
      </div>
      <div className={css.body} data-side={isVisible && !expanded}>
        <div ref={reading} className={css.reading} inert={expanded}>
          {children}
        </div>
        {active && (
          <aside
            key={scope}
            id="mentor-dock"
            ref={aside}
            tabIndex={-1}
            aria-label="Наставник по теме"
            className={css.dock}
            hidden={!isVisible}
            data-full={expanded}
          >
            <div className={css.controls}>
              <strong>Наставник</strong>
              <label className={css.range}>
                Ширина
                <input
                  aria-label="Ширина панели наставника"
                  type="range"
                  min={330}
                  max={700}
                  step={2}
                  value={width}
                  onChange={(e) => move(Number(e.currentTarget.value))}
                  onKeyUp={(e) => persist(Number(e.currentTarget.value))}
                  onPointerUp={(e) => persist(Number(e.currentTarget.value))}
                  onBlur={(e) => {
                    if (resizing !== null)
                      persist(Number(e.currentTarget.value));
                  }}
                />
              </label>
              <button
                type="button"
                aria-label={expanded ? "Вернуться к уроку" : "На весь экран"}
                onClick={() => expand(!full)}
              >
                {expanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
              </button>
              <button
                type="button"
                aria-label="Закрыть панель наставника"
                onClick={collapse}
              >
                <PanelRightClose size={18} />
              </button>
            </div>
            <MentorPanel topic={topic} offer={active.offer} onBusy={working} />
          </aside>
        )}
      </div>
      {chosen && (
        <div
          className={css.menu}
          role="group"
          aria-label="Помощь с выделением"
          ref={actions}
          style={{
            left: chosen.x,
            top: chosen.y,
            maxHeight: "calc(100dvh - " + (chosen.y + 12) + "px)",
          }}
        >
          <header>
            <span>
              <Sparkles size={16} aria-hidden />
              Фрагмент · до 3000 знаков
            </span>
            <button
              aria-label="Закрыть меню"
              type="button"
              onClick={() => pop(null)}
            >
              <X size={16} />
            </button>
          </header>
          {(chosen.code ? coding : study).map(([label, prompt]) => (
            <button
              key={label}
              type="button"
              disabled={!!active && busy}
              onClick={() => reveal({ prompt, snippet: chosen.text })}
            >
              {label}
            </button>
          ))}
          <small>Перед отправкой можно проверить текст.</small>
        </div>
      )}
    </div>
  );
}
