"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useAcademy } from "@/components/studio/Studio";
import type { editor } from "monaco-editor";

type Props = {
  value: string;
  language: string;
  onChange: (value: string) => void;
};
export default function Editor({ value, language, onChange }: Props) {
  const { settings } = useAcademy();
  const fontSize =
    settings.editorFont === 14 || settings.editorFont === 18
      ? settings.editorFont
      : 16;
  const theme =
    settings.editorTheme === "vs" || settings.editorTheme === "hc-black"
      ? settings.editorTheme
      : "academy-night";
  const appearance = useRef({ fontSize, theme });
  const setTheme = useRef<typeof editor.setTheme | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const fallback = useRef<HTMLTextAreaElement>(null);
  const instance = useRef<editor.IStandaloneCodeEditor | null>(null);
  const swap = useRef<((lang: string, value: string) => void) | null>(null);
  const selected = useRef(language);
  const [caret, setCaret] = useState({ lineNumber: 1, column: 1 });
  const change = useRef(onChange);
  const current = useRef(value);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  useLayoutEffect(() => {
    selected.current = language;
    change.current = onChange;
    current.current = value;
    swap.current?.(language, value);
  }, [language, value, onChange]);
  useEffect(() => {
    let disposed = false;
    const models = new Map<string, editor.ITextModel>();
    const views = new Map<string, editor.ICodeEditorViewState | null>();
    import("monaco-editor/nls/lang/ru.js")
      .then(() => import("monaco-editor"))
      .then((api) => {
        if (disposed || !box.current) return;
        const scope = globalThis as typeof globalThis & {
          MonacoEnvironment?: {
            getWorker: (id: string, label: string) => Worker;
          };
        };
        scope.MonacoEnvironment ??= {
          getWorker(_id, label) {
            if (label === "css" || label === "scss" || label === "less")
              return new Worker(
                new URL(
                  "monaco-editor/language/css/css.worker.js",
                  import.meta.url,
                ),
                { type: "module" },
              );
            if (label === "html" || label === "handlebars" || label === "razor")
              return new Worker(
                new URL(
                  "monaco-editor/language/html/html.worker.js",
                  import.meta.url,
                ),
                { type: "module" },
              );
            if (label === "typescript" || label === "javascript")
              return new Worker(
                new URL(
                  "monaco-editor/language/typescript/ts.worker.js",
                  import.meta.url,
                ),
                { type: "module" },
              );
            return new Worker(
              new URL("monaco-editor/editor/editor.worker.js", import.meta.url),
              { type: "module" },
            );
          },
        };
        api.editor.defineTheme("academy-night", {
          base: "vs-dark",
          inherit: true,
          rules: [],
          colors: {
            "editor.background": "#0E1320",
            "editor.foreground": "#E3E9F9",
            "editorLineNumber.foreground": "#8996B7",
            "editorLineNumber.activeForeground": "#AFDEFD",
            "editor.lineHighlightBackground": "#192338",
            "editor.selectionBackground": "#344D79",
            "editorCursor.foreground": "#95DEF8",
            "editorIndentGuide.background1": "#253047",
            "editorIndentGuide.activeBackground1": "#4A5778",
          },
        });
        setTheme.current = api.editor.setTheme;
        let currentLanguage = selected.current;
        let switching = false;
        const model = api.editor.createModel(current.current, currentLanguage);
        models.set(currentLanguage, model);
        instance.current = api.editor.create(box.current, {
          model,
          padding: { top: 14, bottom: 14 },
          tabSize: 2,
          links: false,
          dragAndDrop: false,
          fixedOverflowWidgets: true,
          lineNumbersMinChars: 3,
          theme: appearance.current.theme,
          automaticLayout: true,
          minimap: { enabled: false },
          fontSize: appearance.current.fontSize,
          lineHeight: Math.round(appearance.current.fontSize * 1.6),
          wordWrap: "on",
          scrollBeyondLastLine: false,
          ariaLabel: "Редактор кода",
        });
        const active = instance.current;
        // The enclosing lesson offers actions on the highlighted lines.
        // No API call, clipboard access, project read or rewrite is involved.
        function suggest() {
          const range = active.getSelection(),
            source = active.getModel();
          if (!range || !source || range.isEmpty()) return;
          const start = source.getOffsetAt(range.getStartPosition());
          const end = source.getPositionAt(
            Math.min(start + 3000, source.getOffsetAt(range.getEndPosition())),
          );
          const selected = source.getValueInRange(
            range.setEndPosition(end.lineNumber, end.column),
          );
          box.current?.dispatchEvent(
            new CustomEvent("mentor-selection", {
              bubbles: true,
              detail: selected,
            }),
          );
        }
        active.onMouseUp(suggest);
        active.onDidChangeCursorSelection(({ selection }) => {
          if (selection.isEmpty()) {
            box.current?.dispatchEvent(
              new CustomEvent("mentor-selection", {
                bubbles: true,
                detail: "",
              }),
            );
          }
        });
        active.onKeyUp((e) => {
          if (e.shiftKey || e.ctrlKey || e.metaKey) suggest();
        });
        active.addAction({
          id: "academy.explain-selection",
          label: "Объяснить выделенный код",
          run: suggest,
          precondition: "editorHasSelection",
          contextMenuGroupId: "navigation",
          contextMenuOrder: 1,
        });
        swap.current = (lang, text) => {
          switching = true;
          try {
            if (lang !== currentLanguage) {
              views.set(currentLanguage, active.saveViewState());
              let next = models.get(lang);
              if (!next) {
                next = api.editor.createModel(text, lang);
                models.set(lang, next);
              }
              active.setModel(next);
              active.restoreViewState(views.get(lang) ?? null);
              currentLanguage = lang;
            }
            if (active.getValue() !== text) active.setValue(text);
          } finally {
            switching = false;
          }
        };
        active.onDidChangeCursorPosition(({ position }) => setCaret(position));
        active.onDidChangeModelContent(() => {
          if (switching) return;
          const v = instance.current?.getValue();
          if (v !== undefined) change.current(v);
        });
        // Preserve the user's selection when the lightweight fallback hands off.
        const field = fallback.current;
        if (field && field === document.activeElement) {
          const from = model.getPositionAt(field.selectionStart);
          const to = model.getPositionAt(field.selectionEnd);
          active.setSelection(
            new api.Range(
              from.lineNumber,
              from.column,
              to.lineNumber,
              to.column,
            ),
          );
          requestAnimationFrame(() => {
            if (!disposed && document.activeElement === document.body)
              active.focus();
          });
        }
        setReady(true);
      })
      .catch(() => {
        if (!disposed) setFailed(true);
      });
    return () => {
      disposed = true;
      instance.current?.dispose();
      models.forEach((m) => m.dispose());
      instance.current = null;
      swap.current = null;
    };
  }, []);
  useEffect(() => {
    appearance.current = { fontSize, theme };
    instance.current?.updateOptions({
      fontSize,
      lineHeight: Math.round(fontSize * 1.6),
    });
    setTheme.current?.(theme);
  }, [fontSize, theme]);
  return (
    <>
      <div
        ref={box}
        hidden={!ready}
        style={{ height: "var(--code-height, 340px)", overflow: "hidden" }}
      />
      <p
        className="editor-shortcuts"
        style={{ fontSize: "0.76rem", padding: ".4rem .7rem" }}
      >
        {ready ? (
          <>
            <strong>
              {language === "cpp" ? "C++" : language.toUpperCase()}
            </strong>{" "}
            <span>
              Строка {caret.lineNumber}, столбец {caret.column}
            </span>{" "}
            <span>Ctrl+F поиск · Ctrl+Z отмена · Ctrl+M выход по Tab</span>
          </>
        ) : failed ? (
          "Открыт простой редактор. Monaco недоступен."
        ) : (
          "Загружаем Monaco…"
        )}
      </p>
      {!ready && (
        <textarea
          ref={fallback}
          aria-label="Редактор кода"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={13}
          style={{ fontSize }}
          spellCheck={false}
          data-editor-mode={failed ? "fallback" : "loading"}
        />
      )}
    </>
  );
}
