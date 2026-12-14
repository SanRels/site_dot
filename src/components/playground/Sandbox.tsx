"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useSearchParams } from "next/navigation";
import { useDraft, SaveStatus } from "../studio/Draft";
import { Braces, Cpu, Terminal } from "lucide-react";
import Editor from "./Editor";
import DevOpsLab from "./DevOpsLab";
import CppLab from "./CppLab";
import { useAcademy } from "@/components/studio/Studio";
import { exercises, getExercise, evaluateExercise } from "./exercises";
import {
  type Files,
  type Log,
  checkMarkup,
  makePreview,
  previewToken,
  readLog,
  starter,
} from "./preview";
import css from "./sandbox.module.css";

const tabs = [
  { id: "cpp", name: "C++", Icon: Cpu },
  { id: "frontend", name: "Фронтенд", Icon: Braces },
  { id: "devops", name: "DevOps", Icon: Terminal },
] as const;
type Mode = (typeof tabs)[number]["id"];
const keys = ["index.html", "style.css", "script.js"] as const;
const langs = {
  "index.html": "html",
  "style.css": "css",
  "script.js": "javascript",
};
const example =
  '#include <iostream>\n\nint main() {\n  int x = 0;\n  if (std::cin >> x) std::cout << x * 2 << "\\n";\n}';
const cap = (s: string) => s.slice(0, 32000);
type Runtime = {
  available: boolean;
  reason?: string;
  phase?: string;
  stdout?: string;
  stderr?: string;
  exitCode?: number | null;
  durationMs?: number;
  timedOut?: boolean;
  outputLimited?: boolean;
};

type Layout = { file: keyof Files; width: number; split: number; mode: Mode };
const legacy = () =>
  JSON.parse(localStorage.getItem("dev-academy.sandbox.v1") || "null");
const defaults: Layout = {
  file: "index.html",
  width: 0,
  split: 50,
  mode: "frontend",
};
const validMode = (mode: unknown): mode is Mode =>
  tabs.some((t) => t.id === mode);
function validLayout(value: unknown) {
  const v = value as Layout | null;
  return (
    !!v &&
    validMode(v.mode) &&
    keys.includes(v.file) &&
    Number.isFinite(v.width) &&
    v.width >= 0 &&
    v.width <= 1920 &&
    Number.isFinite(v.split) &&
    v.split >= 30 &&
    v.split <= 70
  );
}
const isSource = (v: unknown) => typeof v === "string" && v.length <= 32000;
export default function Sandbox() {
  const params = useSearchParams();
  return (
    <Playground
      key={params.toString()}
      requested={params.get("track")}
      lab={params.get("exercise")}
    />
  );
}
function Playground({
  requested,
  lab,
}: {
  requested: string | null;
  lab: string | null;
}) {
  const { setPrefs } = useAcademy();
  const exercise = getExercise(lab);
  const cppLab = lab === "sum-pair" || lab === "count-positive" ? lab : null;
  const [selected, select] = useState<string | null>(cppLab);
  const preferences = useDraft<Layout>(
    "sandbox.layout",
    defaults,
    validLayout,
    () => {
      const split = legacy()?.split;
      return split == null ? undefined : { ...defaults, split };
    },
  );
  const { file, split, width } = preferences.value;
  const [override, choose] = useState<Mode | null>(
    exercise
      ? "frontend"
      : cppLab
        ? "cpp"
        : validMode(requested)
          ? requested
          : null,
  );
  const mode = override ?? preferences.value.mode;
  function rememberSelection(mode: Mode, cppId: string | null) {
    const exerciseId =
      mode === "cpp" ? cppId : mode === "frontend" ? exercise : null;
    void setPrefs({
      lastSession:
        "/sandbox?track=" +
        mode +
        (exerciseId ? "&exercise=" + exerciseId : ""),
    });
  }
  function setMode(mode: Mode) {
    rememberSelection(mode, selected);
    choose(mode);
    preferences.change((prev) => ({ ...prev, mode }), true);
  }
  const web = useDraft<Files>(
    "sandbox.web." + (exercise ?? "free"),
    exercise ? exercises[exercise].files : starter,
    (v) => !!v && keys.every((k) => isSource((v as Files)[k])),
    () => {
      const old = legacy();
      return exercise ? old?.labs?.[exercise] : old?.files;
    },
  );
  const files = web.value;
  const setFiles = web.change;
  const cpp = useDraft(
    "sandbox.cpp." + (selected ?? "free"),
    { source: example, stdin: "" },
    (v) => {
      const c = v as { source: string; stdin: string } | null;
      return (
        !!c &&
        isSource(c.source) &&
        typeof c.stdin === "string" &&
        c.stdin.length <= 8192
      );
    },
    () => {
      if (selected) return;
      const old = legacy();
      if (old?.source == null && old?.stdin == null) return;
      return { source: old.source ?? example, stdin: old.stdin ?? "" };
    },
  );
  const { source, stdin } = cpp.value;
  function setSource(source: string) {
    cpp.change((prev) => ({ ...prev, source }));
  }
  const shell = useDraft<string>(
    "sandbox.devops",
    'pwd\nls -la\nprintf "%s\\n" "$HOME"',
    isSource,
    () => legacy()?.devops,
  );
  const drafts = [preferences, web, cpp, shell];
  const loaded = drafts.every((d) => d.ready);
  const [hint, setHint] = useState(0);
  const [checking, setChecking] = useState(false);
  const [report, setReport] = useState<string[] | null>(null);
  const [preview, setPreview] = useState("");
  const [logs, setLogs] = useState<Log[]>([]);
  const [issues, setIssues] = useState<string[] | null>(null);
  const [run, setRun] = useState(false);
  const [full, setFull] = useState(false);
  const [runtime, setRuntime] = useState<Runtime | null>(null);
  const [result, setResult] = useState<Runtime | null>(null);
  const [busy, setBusy] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const limiter = useRef({ since: 0, count: 0 });
  const render = (docs: Files, execution: boolean) =>
    makePreview(docs, previewToken(), execution);
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.origin !== "null" || e.source !== frame.current?.contentWindow)
        return;
      const log = readLog(e.data);
      if (!log) return;
      const now = Date.now();
      if (now - limiter.current.since > 1000)
        limiter.current = { since: now, count: 0 };
      if (++limiter.current.count > 30) return;
      setLogs((x) => [...x.slice(-99), log]);
    }
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
    };
  }, []);
  useEffect(() => {
    if (!loaded || mode !== "frontend") return;
    const id = setTimeout(() => {
      if (!run) setPreview(render(files, false));
    }, 240);
    return () => clearTimeout(id);
  }, [files, mode, run, loaded]);
  useEffect(() => {
    if (mode !== "cpp") return;
    const ctrl = new AbortController();
    fetch("/api/runtime", { signal: ctrl.signal, cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw Error();
        setRuntime((await r.json()) as Runtime);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setRuntime({ available: false });
      });
    return () => ctrl.abort();
  }, [mode]);
  async function execute(action: "compile" | "run") {
    setBusy(true);
    setResult(null);
    try {
      const response = await fetch("/api/runtime", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: "cpp", source, stdin, action }),
      });
      setResult((await response.json()) as Runtime);
    } catch {
      setResult({
        available: false,
        reason: "Изолированный исполнитель недоступен.",
      });
    } finally {
      setBusy(false);
    }
  }
  function stop() {
    setRun(false);
    setLogs([]);
    setPreview(render(files, false));
  }
  if (!loaded) return <SaveStatus drafts={drafts} />;
  return (
    <section className={css.shell} aria-label="Учебная песочница">
      <div role="tablist" aria-label="Среда разработки" className={css.tabs}>
        {tabs.map(({ id, name, Icon }, i) => (
          <button
            key={id}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            role="tab"
            id={`academy-tab-${id}`}
            aria-controls={`academy-panel-${id}`}
            aria-selected={mode === id}
            tabIndex={mode === id ? 0 : -1}
            data-mode={id}
            onClick={() => {
              stop();
              setMode(id);
            }}
            onKeyDown={(e) => {
              const next =
                e.key === "Home"
                  ? 0
                  : e.key === "End"
                    ? 2
                    : e.key === "ArrowRight"
                      ? (i + 1) % 3
                      : e.key === "ArrowLeft"
                        ? (i + 2) % 3
                        : -1;
              if (next >= 0) {
                e.preventDefault();
                stop();
                setMode(tabs[next].id);
                buttons.current[next]?.focus();
              }
            }}
          >
            <Icon size={18} aria-hidden="true" />
            {name}
          </button>
        ))}
      </div>
      <SaveStatus drafts={drafts} />
      <div
        role="tabpanel"
        id={`academy-panel-${mode}`}
        aria-labelledby={`academy-tab-${mode}`}
      >
        {mode === "frontend" ? (
          <>
            {exercise && (
              <div className={css.panel}>
                <h2>{exercises[exercise].title}</h2>
                <ol>
                  {exercises[exercise].objectives.map((o) => (
                    <li key={o}>{o}</li>
                  ))}
                </ol>
                <div className={css.actions}>
                  <button
                    type="button"
                    disabled={checking}
                    onClick={async () => {
                      setChecking(true);
                      try {
                        const found = await evaluateExercise(exercise, files);
                        setReport(found);
                        if (!found.length) {
                          try {
                            await setPrefs({ ["lab_" + exercise]: true });
                          } catch {
                            /* Local verdict remains available. */
                          }
                        }
                      } catch {
                        setReport([
                          "Проверка не завершилась. Попробуй ещё раз.",
                        ]);
                      } finally {
                        setChecking(false);
                      }
                    }}
                  >
                    {checking ? "Проверяю…" : "Проверить упражнение"}
                  </button>
                  <button
                    type="button"
                    disabled={hint >= exercises[exercise].hints.length}
                    onClick={() => setHint((x) => x + 1)}
                  >
                    Следующая подсказка
                  </button>
                </div>
                {hint > 0 && (
                  <ol>
                    {exercises[exercise].hints.slice(0, hint).map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ol>
                )}
                <div aria-live="polite">
                  {report &&
                    (report.length ? (
                      <ul>
                        {report.map((r) => (
                          <li key={r}>{r}</li>
                        ))}
                      </ul>
                    ) : (
                      <p>Все локальные проверки пройдены.</p>
                    ))}
                </div>
                <p className={css.muted}>
                  Это проверка в браузере, а не скрытая серверная оценка.
                </p>
              </div>
            )}
            <p className={css.muted}>
              HTML и CSS обновляются автоматически. Произвольный JavaScript
              выключен. Для своего кода доступен отдельный режим доверенного
              запуска, без гарантии сетевой или процессорной изоляции.
            </p>
            <label className={css.split}>
              Ширина панели редактора{" "}
              <input
                type="range"
                min={30}
                max={70}
                step={5}
                value={split}
                onChange={(e) =>
                  preferences.change({
                    ...preferences.value,
                    split: Number(e.target.value),
                  })
                }
              />{" "}
              <output>{split}%</output>
            </label>
            <div
              className={css.grid}
              style={
                {
                  ["--editor-share"]: split + "fr",
                  ["--preview-share"]: 100 - split + "fr",
                } as CSSProperties
              }
            >
              <div className={css.panel}>
                <div className={css.actions}>
                  {keys.map((k) => (
                    <button
                      type="button"
                      aria-pressed={file === k}
                      key={k}
                      onClick={() =>
                        preferences.change(
                          { ...preferences.value, file: k },
                          true,
                        )
                      }
                    >
                      {k}
                    </button>
                  ))}
                </div>
                <Editor
                  key={file}
                  language={langs[file]}
                  value={files[file]}
                  onChange={(v) => {
                    if (run) stop();
                    setIssues(null);
                    setReport(null);
                    setFiles((o) => ({ ...o, [file]: cap(v) }));
                  }}
                />
                <div className={css.actions}>
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        !window.confirm(
                          "Запустить только собственный или проверенный JavaScript? Код может зависнуть или попытаться открыть адрес внутри окна предпросмотра.",
                        )
                      )
                        return;
                      setLogs([]);
                      setPreview(render(files, true));
                      setRun(true);
                    }}
                  >
                    Запустить доверенный JavaScript
                  </button>
                  <button
                    type="button"
                    onClick={() => setIssues(checkMarkup(files["index.html"]))}
                  >
                    Проверить структуру HTML
                  </button>
                  {run && (
                    <button type="button" onClick={stop}>
                      Остановить предпросмотр
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        window.confirm(
                          "Заменить текущие три файла учебным примером?",
                        )
                      ) {
                        stop();
                        setIssues(null);
                        setFiles(
                          exercise ? exercises[exercise].files : starter,
                        );
                        setReport(null);
                        setHint(0);
                      }
                    }}
                  >
                    Восстановить пример
                  </button>
                </div>
                {issues && (
                  <div aria-live="polite">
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
              </div>
              <div className={css.panel + " " + (full ? css.full : "")}>
                <div className={css.actions}>
                  <button
                    type="button"
                    onClick={() =>
                      preferences.change(
                        { ...preferences.value, width: 0 },
                        true,
                      )
                    }
                  >
                    Компьютер
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      preferences.change(
                        { ...preferences.value, width: 768 },
                        true,
                      )
                    }
                  >
                    Планшет
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      preferences.change(
                        { ...preferences.value, width: 390 },
                        true,
                      )
                    }
                  >
                    Телефон
                  </button>
                  <button type="button" onClick={() => setFull((v) => !v)}>
                    {full ? "Свернуть" : "Развернуть"}
                  </button>
                  <label>
                    Ширина{" "}
                    <input
                      type="number"
                      min={0}
                      max={1920}
                      value={width}
                      onChange={(e) =>
                        preferences.change({
                          ...preferences.value,
                          width: Math.min(
                            1920,
                            Math.max(0, Number(e.target.value)),
                          ),
                        })
                      }
                    />
                  </label>
                </div>
                <iframe
                  title="Предпросмотр сайта"
                  sandbox="allow-scripts"
                  referrerPolicy="no-referrer"
                  srcDoc={preview}
                  ref={frame}
                  style={{ width: width ? `min(100%, ${width}px)` : "100%" }}
                />
                <details open>
                  <summary>Консоль JavaScript</summary>
                  <pre aria-live="polite">
                    {logs.length
                      ? logs.map((l) => `[${l.type}] ${l.message}`).join("\n")
                      : "Сообщений нет."}
                  </pre>
                </details>
              </div>
            </div>
          </>
        ) : mode === "cpp" ? (
          <>
            <CppLab
              source={source}
              selected={selected}
              onSelect={(id) => {
                select(id);
                rememberSelection("cpp", id);
                setResult(null);
              }}
              loadStarter={setSource}
              runnerReady={!!runtime?.available}
            />
            <p className={css.muted}>
              {runtime === null
                ? "Проверяю доступность исполнителя…"
                : runtime.available
                  ? "Изолированный исполнитель доступен."
                  : "Без изолированного исполнителя запуск выключен."}
            </p>
            <div className={css.grid}>
              <div className={css.panel}>
                <Editor
                  key="cpp"
                  language="cpp"
                  value={source}
                  onChange={(v) => setSource(cap(v))}
                />
              </div>
              <div className={css.panel}>
                <label>
                  Стандартный ввод
                  <textarea
                    rows={4}
                    value={stdin}
                    onChange={(e) =>
                      cpp.change({
                        source,
                        stdin: e.target.value.slice(0, 8192),
                      })
                    }
                  />
                </label>
                <div className={css.actions}>
                  {(["compile", "run"] as const).map((a) => (
                    <button
                      type="button"
                      key={a}
                      disabled={busy || !runtime?.available}
                      onClick={() => void execute(a)}
                    >
                      {a === "compile"
                        ? "Скомпилировать"
                        : "Скомпилировать и запустить"}
                    </button>
                  ))}
                </div>
                <div aria-live="polite">
                  {busy ? (
                    "Запуск…"
                  ) : result?.available ? (
                    <>
                      <p>
                        Код выхода: {result.exitCode ?? "—"} ·{" "}
                        {result.durationMs ?? 0} мс
                        {result.timedOut ? " · превышено время" : ""}
                        {result.outputLimited ? " · вывод ограничен" : ""}
                      </p>
                      <p>Стандартный вывод</p>
                      <pre>{result.stdout || "—"}</pre>
                      <p>Диагностика</p>
                      <pre>{result.stderr || "—"}</pre>
                    </>
                  ) : (
                    (result?.reason ?? runtime?.reason ?? "")
                  )}
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            <p className={css.muted}>
              Черновик команд DevOps. Написанные здесь команды не исполняются
              автоматически.
            </p>
            <div className={css.panel}>
              <Editor
                key="devops"
                language="shell"
                value={shell.value}
                onChange={(v) => shell.change(cap(v))}
              />
            </div>
            <DevOpsLab />
          </>
        )}
      </div>
    </section>
  );
}
