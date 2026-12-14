"use client";
import { useEffect, useRef, useState } from "react";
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
      : "vs-dark";
  const appearance = useRef({ fontSize, theme });
  const setTheme = useRef<typeof editor.setTheme | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const instance = useRef<editor.IStandaloneCodeEditor | null>(null);
  const model = useRef<editor.ITextModel | null>(null);
  const change = useRef(onChange);
  const current = useRef(value);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    change.current = onChange;
    current.current = value;
  }, [value, onChange]);
  useEffect(() => {
    let disposed = false;
    import("monaco-editor")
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
        setTheme.current = api.editor.setTheme;
        model.current = api.editor.createModel(current.current, language);
        instance.current = api.editor.create(box.current, {
          model: model.current,
          theme: appearance.current.theme,
          automaticLayout: true,
          minimap: { enabled: false },
          fontSize: appearance.current.fontSize,
          wordWrap: "on",
          scrollBeyondLastLine: false,
          ariaLabel: "Редактор кода",
        });
        instance.current.onDidChangeModelContent(() => {
          const v = instance.current?.getValue();
          if (v !== undefined) change.current(v);
        });
        setReady(true);
      })
      .catch(() => {
        if (!disposed) setFailed(true);
      });
    return () => {
      disposed = true;
      instance.current?.dispose();
      model.current?.dispose();
      instance.current = null;
      model.current = null;
    };
  }, [language]);
  useEffect(() => {
    appearance.current = { fontSize, theme };
    instance.current?.updateOptions({ fontSize });
    setTheme.current?.(theme);
  }, [fontSize, theme]);
  useEffect(() => {
    if (model.current && model.current.getValue() !== value)
      model.current.setValue(value);
  }, [value]);
  return (
    <>
      <div ref={box} hidden={!ready} style={{ height: 340 }} />
      <p className="editor-shortcuts">
        Отмена: Ctrl+Z (⌘+Z на Mac). История отмены действует в открытом
        редакторе и не сохраняется при смене файла или среды; текст черновика
        сохраняется.
      </p>
      {!ready && (
        <textarea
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
