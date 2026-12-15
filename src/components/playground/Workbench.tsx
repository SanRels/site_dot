"use client";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import {
  ChevronRight,
  Code2,
  FileCode2,
  FileType2,
  FolderOpen,
  Maximize,
  Minimize,
  Monitor,
  Keyboard,
  ScanEye,
  CodeXml,
  CheckCheck,
  PanelLeft,
  Play,
  RotateCcw,
  RotateCw,
  Smartphone,
  Square,
  Tablet,
  Trash2,
} from "lucide-react";
import Editor from "./Editor";
import {
  type Files,
  type Log,
  checkMarkup,
  makePreview,
  previewToken,
  readLog,
} from "./preview";
import css from "./sandbox.module.css";

export const keys = ["index.html", "style.css", "script.js"] as const;
const langs = {
  "index.html": "html",
  "style.css": "css",
  "script.js": "javascript",
};
const icons = {
  "index.html": Code2,
  "style.css": FileType2,
  "script.js": FileCode2,
};
export type WebLayout = {
  file: keyof Files;
  width: number;
  height?: number;
  split: number;
  explorer?: boolean;
};
type Props = {
  files: Files;
  layout: WebLayout;
  update: (patch: Partial<WebLayout>) => void;
  change: (name: keyof Files, value: string) => void;
  reset: () => Files;
};
type Rendered = { doc: string; session: string; active: boolean };
function render(files: Files, active = false): Rendered {
  const session = previewToken();
  return { doc: makePreview(files, session, active), session, active };
}

export function Screen({
  children,
  name,
  className,
}: {
  children: ReactNode;
  name: string;
  className: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [full, toggle] = useState(false);
  const [error, warn] = useState("");
  useEffect(() => {
    function leave() {
      toggle(document.fullscreenElement === ref.current);
    }
    document.addEventListener("fullscreenchange", leave);
    return () => document.removeEventListener("fullscreenchange", leave);
  }, []);
  return (
    <div ref={ref} className={className}>
      <button
        type="button"
        className={css.enlarge}
        title={full ? "Свернуть" : "Развернуть: " + name}
        aria-label={full ? "Свернуть: " + name : "Развернуть: " + name}
        onClick={async () => {
          try {
            warn("");
            if (full) await document.exitFullscreen();
            else await ref.current?.requestFullscreen();
          } catch {
            warn("Полноэкранный режим недоступен. Используй режим фокуса.");
          }
        }}
      >
        {full ? <Minimize size={16} /> : <Maximize size={16} />}
      </button>
      {error && <p role="alert">{error}</p>}
      {children}
    </div>
  );
}

const clamp = (n: number) => Math.min(70, Math.max(30, Math.round(n)));
export function Divider({
  value,
  commit,
  resize,
}: {
  value: number;
  commit: (next: number) => void;
  resize: (next: number | null) => void;
}) {
  function pos(e: PointerEvent<HTMLDivElement>) {
    const pair = e.currentTarget.parentElement!.getBoundingClientRect();
    return clamp((100 * (e.clientX - pair.left)) / pair.width);
  }
  return (
    <div
      role="separator"
      aria-label="Ширина панели редактора"
      aria-valuenow={value}
      aria-valuetext={value + " %"}
      aria-valuemin={30}
      aria-valuemax={70}
      aria-orientation="vertical"
      tabIndex={0}
      className={css.handle}
      title={
        "Редактор " +
        value +
        " %. Перетащи или используй ← и →. Двойной щелчок — поровну."
      }
      onKeyDown={(e) => {
        const next = (
          {
            ArrowLeft: value - 2,
            ArrowRight: value + 2,
            Home: 30,
            End: 70,
          } as Record<string, number>
        )[e.key];
        if (typeof next === "number") {
          e.preventDefault();
          commit(clamp(next));
        }
      }}
      onPointerDown={(e) => {
        if (e.button === 0) {
          e.currentTarget.setPointerCapture(e.pointerId);
          e.preventDefault();
        }
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) resize(pos(e));
      }}
      onPointerUp={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
          commit(pos(e));
          resize(null);
        }
      }}
      onLostPointerCapture={() => resize(null)}
      onDoubleClick={() => commit(50)}
    />
  );
}

function Viewport({
  width,
  height = 0,
  update,
}: Pick<WebLayout, "width" | "height"> & Pick<Props, "update">) {
  const form = useRef<HTMLFormElement>(null);
  useLayoutEffect(() => {
    const el = form.current;
    if (!el) return;
    for (const [name, n] of [
      ["width", width],
      ["height", height],
    ] as const) {
      const field = el.elements.namedItem(name);
      if (field instanceof HTMLInputElement) field.value = n ? String(n) : "";
    }
  }, [width, height]);
  return (
    <>
      {(
        [
          [Monitor, "Компьютер", 0],
          [Tablet, "Планшет", 768],
          [Smartphone, "Телефон", 390],
        ] as const
      ).map(([Icon, name, w]) => (
        <button
          key={name}
          type="button"
          title={name}
          aria-label={name}
          aria-pressed={width === w && !height}
          onClick={() => update({ width: w, height: 0 })}
        >
          <Icon size={17} />
        </button>
      ))}
      <form
        className={css.size}
        ref={form}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          update({
            width: Number(data.get("width")),
            height: Number(data.get("height")),
          });
        }}
      >
        <input
          aria-label="Ширина в пикселях"
          placeholder="Авто"
          title="Ширина, до 1920 пикселей. Очисти для автоматического размера."
          name="width"
          type="number"
          min={1}
          max={1920}
          defaultValue={width || ""}
        />
        ×
        <input
          aria-label="Высота в пикселях"
          placeholder="Авто"
          title="Высота, до 1600 пикселей. Очисти для автоматического размера."
          name="height"
          type="number"
          min={1}
          max={1600}
          defaultValue={height || ""}
        />
        <button
          type="submit"
          title="Применить размеры"
          aria-label="Применить размеры"
        >
          <ChevronRight size={16} />
        </button>
      </form>
    </>
  );
}

const compactScreen = "(max-width: 860px)";
function listenForCompact(change: () => void) {
  const view = window.matchMedia(compactScreen);
  view.addEventListener("change", change);
  return () => view.removeEventListener("change", change);
}

export default function Workbench({
  files,
  layout,
  update,
  change,
  reset,
}: Props) {
  const { file, width, height } = layout;
  const compact = useSyncExternalStore(
    listenForCompact,
    () => window.matchMedia(compactScreen).matches,
    () => false,
  );
  // A transient mobile tree should not overwrite the saved desktop layout.
  const [mobileFiles, showMobileFiles] = useState(false);
  const explorer = compact ? mobileFiles : layout.explorer !== false;
  const [drag, resize] = useState<number | null>(null);
  const split = drag ?? layout.split;
  const [preview, setPreview] = useState<Rendered | null>(null);
  const [logs, setLogs] = useState<Log[]>([]);
  const [issues, setIssues] = useState<string[] | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const consolePanel = useRef<HTMLDetailsElement>(null);
  const run = preview?.active === true;
  const [dimensions, readDimensions] = useState("");
  useLayoutEffect(() => {
    const windowFrame = frame.current;
    if (!windowFrame || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect;
      readDimensions(Math.round(w) + " × " + Math.round(h));
    });
    watch.observe(windowFrame);
    return () => watch.disconnect();
  }, [preview]);
  useEffect(() => {
    if (run) return;
    const timer = setTimeout(() => setPreview(render(files)), 240);
    return () => clearTimeout(timer);
  }, [files, run]);
  useLayoutEffect(() => {
    if (!preview?.active) return;
    let since = 0,
      count = 0;
    function message(e: MessageEvent) {
      if (
        e.origin !== "null" ||
        e.source !== frame.current?.contentWindow ||
        e.data?.session !== preview?.session
      )
        return;
      const log = readLog(e.data);
      if (!log) return;
      const now = Date.now();
      if (now - since >= 1000) {
        since = now;
        count = 0;
      }
      if (++count > 30) return;
      setLogs((last) => [...last.slice(-99), log]);
      if (consolePanel.current) consolePanel.current.open = true;
    }
    window.addEventListener("message", message);
    return () => window.removeEventListener("message", message);
  }, [preview]);
  function refresh(active = false) {
    if (
      active &&
      !confirm(
        "Запустить только собственный или проверенный JavaScript? Код может зависнуть или попытаться открыть адрес внутри окна предпросмотра.",
      )
    )
      return;
    setLogs([]);
    setPreview(render(files, active));
  }
  function fileButton(k: keyof Files, tree = false) {
    const Icon = icons[k];
    return (
      <button
        type="button"
        data-lang={langs[k]}
        key={k}
        aria-label={tree ? "Открыть файл " + k : k}
        aria-pressed={k === file}
        aria-keyshortcuts={"Alt+" + (keys.indexOf(k) + 1)}
        title={k + " · Alt+" + (keys.indexOf(k) + 1)}
        onClick={() => update({ file: k })}
      >
        <Icon aria-hidden size={16} />
        {k}
        {tree && <kbd aria-hidden>{keys.indexOf(k) + 1}</kbd>}
      </button>
    );
  }
  return (
    <div
      onKeyDownCapture={(e) => {
        if (e.nativeEvent.isComposing || e.repeat) return;
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !e.altKey) {
          e.preventDefault();
          e.stopPropagation();
          refresh(e.shiftKey);
        }
        const index = ["Digit1", "Digit2", "Digit3"].indexOf(e.code);
        if (e.altKey && index >= 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
          e.preventDefault();
          e.stopPropagation();
          update({ file: keys[index] });
        }
      }}
    >
      <div className={css.topline}>
        <div className={css.actions}>
          <button
            type="button"
            aria-expanded={explorer}
            aria-controls="academy-files"
            onClick={() =>
              compact
                ? showMobileFiles(!explorer)
                : update({ explorer: !explorer })
            }
          >
            <PanelLeft size={16} aria-hidden />
            Файлы проекта
          </button>
          <span className={css.live} data-active={run}>
            {run
              ? "JavaScript включён до правки"
              : "HTML и CSS · автообновление"}
          </span>
        </div>
        <div className={css.actions}>
          {run ? (
            <button type="button" onClick={() => refresh()}>
              <Square size={15} />
              Остановить предпросмотр
            </button>
          ) : (
            <button
              className={css.launch}
              type="button"
              title="Только для своего кода · Ctrl+Shift+Enter"
              aria-keyshortcuts="Control+Shift+Enter Meta+Shift+Enter"
              onClick={() => refresh(true)}
            >
              <Play size={15} fill="currentColor" />
              Запустить доверенный JavaScript
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (confirm("Заменить текущие три файла учебным примером?")) {
                setPreview(render(reset()));
                setLogs([]);
                setIssues(null);
              }
            }}
          >
            <RotateCcw size={15} />
            Восстановить пример
          </button>
        </div>
      </div>
      <div className={css.ide} data-explorer={explorer}>
        <aside
          className={css.explorer}
          id="academy-files"
          aria-label="Файлы проекта"
          hidden={!explorer}
        >
          <strong>
            <FolderOpen size={16} />
            Веб-проект
          </strong>
          {keys.map((k) => fileButton(k, true))}
          <div className={css.shortcuts}>
            <strong>
              <Keyboard size={16} aria-hidden />С клавиатуры
            </strong>
            <p>
              <kbd>Alt + 1 / 2 / 3</kbd>Сменить файл
            </p>
            <p>
              <kbd>Ctrl + Enter</kbd>Обновить без JS
            </p>
            <p>
              <kbd>Ctrl + Shift + Enter</kbd>Запросить запуск JS
            </p>
          </div>
        </aside>
        <div
          className={css.pair}
          style={
            {
              "--editor-share": split + "fr",
              "--preview-share": 100 - split + "fr",
            } as CSSProperties
          }
        >
          <Screen className={css.codePane} name="Редактор">
            <div role="group" aria-label="Открытые файлы" className={css.files}>
              <span className={css.mobileFilename}>{file}</span>
              {keys.map((k) => fileButton(k))}
            </div>
            <Editor
              value={files[file]}
              language={langs[file]}
              onChange={(v) => {
                if (run) {
                  setPreview(null);
                  setLogs([]);
                }
                setIssues(null);
                change(file, v);
              }}
            />
            <div className={css.actions}>
              <button
                type="button"
                onClick={() => setIssues(checkMarkup(files["index.html"]))}
              >
                <CheckCheck size={16} aria-hidden />
                Проверить структуру HTML
              </button>
            </div>
            {issues && (
              <div role="status" className={css.callout}>
                {issues.length ? (
                  <ul>
                    {issues.map((i) => (
                      <li key={i}>{i}</li>
                    ))}
                  </ul>
                ) : (
                  <p>
                    Проверки структуры пройдены: основной блок, заголовок и
                    доступные подписи.
                  </p>
                )}
              </div>
            )}
          </Screen>
          <Divider
            value={split}
            commit={(split) => update({ split })}
            resize={resize}
          />
          <Screen className={css.viewPane} name="Предпросмотр">
            <div className={css.viewTitle}>
              <ScanEye size={17} aria-hidden />
              <strong>Предпросмотр</strong>
              <span
                className={css.measure}
                aria-label="Размер предпросмотра в пикселях"
              >
                {preview && dimensions ? dimensions + " px" : "index.html"}
              </span>
            </div>
            <div className={css.devices}>
              <button
                type="button"
                title="Обновить HTML и CSS без JavaScript · Ctrl+Enter"
                aria-label="Обновить без JavaScript"
                aria-keyshortcuts="Control+Enter Meta+Enter"
                onClick={() => refresh()}
              >
                <RotateCw size={16} />
              </button>
              <Viewport width={width} height={height} update={update} />
            </div>
            {!files["index.html"].trim() && (
              <p role="status" className={css.callout}>
                <CodeXml size={16} aria-hidden /> В index.html пока нет
                разметки. Добавь заголовок, например{" "}
                <code>{"<h1>Привет!</h1>"}</code>.
              </p>
            )}
            <div
              className={css.viewport}
              tabIndex={0}
              role="region"
              aria-label="Область предпросмотра"
            >
              {preview && (
                <iframe
                  key={preview.session}
                  title="Предпросмотр сайта"
                  sandbox={preview.active ? "allow-scripts" : ""}
                  referrerPolicy="no-referrer"
                  srcDoc={preview.doc}
                  ref={frame}
                  style={{ width: width || "100%", height: height || "100%" }}
                />
              )}
            </div>
            <details ref={consolePanel} className={css.console} open>
              <summary>Консоль JavaScript · {logs.length}</summary>
              <button
                type="button"
                aria-label="Очистить консоль"
                title="Очистить консоль"
                disabled={!logs.length}
                onClick={() => setLogs([])}
              >
                <Trash2 size={16} />
              </button>
              <pre aria-live="polite">
                {logs.length
                  ? logs.map((l, i) => (
                      <span key={i} data-level={l.type}>
                        [{l.type}] {l.message}
                        {"\n"}
                      </span>
                    ))
                  : "Сообщений нет."}
              </pre>
            </details>
          </Screen>
        </div>
      </div>
      <p className={css.muted}>
        JavaScript выключен по умолчанию. Запускай только свой код: полной
        изоляции сети и процессора нет. Перезагрузка страницы вернёт безопасный
        режим.
      </p>
      <details className={css.help}>
        <summary>Управление и ограничения</summary>
        <p>
          Alt+1, 2, 3 — сменить файл. Ctrl+Enter — обновить без JavaScript.
          Ctrl+Shift+Enter — запросить запуск своего кода. Разделитель можно
          перетаскивать или менять стрелками; двойной щелчок делит экран
          поровну.
        </p>
        <p>
          Для произвольного размера задай ширину и высоту в пикселях, затем
          нажми Enter. Если макет шире панели, прокручивай его внутри окна.
          Пустое поле — автоматический размер.
        </p>
        <p>
          Изменения останавливают запущенный скрипт. Веб-проект состоит из трёх
          файлов, подключённых автоматически. Внешние ресурсы, обработчики в
          атрибутах и отправка форм отключены. Консоль сохраняет до 100
          последних сообщений по 512 символов, до 30 в секунду.
        </p>
      </details>
    </div>
  );
}
