"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Braces, Cpu, Terminal } from "lucide-react";
import Editor from "./Editor";
import DevOpsLab from "./DevOpsLab";
import CppLab from "./CppLab";
import { useAcademy } from "@/components/studio/Studio";
import {
  exercises,
  getExercise,
  evaluateExercise,
  type ExerciseId,
} from "./exercises";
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

export default function Sandbox() {
  const { setPrefs } = useAcademy();
  const [exercise, setExercise] = useState<ExerciseId | null>(null);
  const [hint, setHint] = useState(0);
  const [checking, setChecking] = useState(false);
  const [report, setReport] = useState<string[] | null>(null);
  const [mode, setMode] = useState<Mode>("frontend");
  const [file, setFile] = useState<keyof Files>("index.html");
  const [files, setFiles] = useState<Files>(starter);
  const [source, setSource] = useState(example);
  const [stdin, setStdin] = useState("");
  const [devops, setDevops] = useState('pwd\nls -la\nprintf "%s\\n" "$HOME"');
  const [loaded, setLoaded] = useState(false);
  const [preview, setPreview] = useState("");
  const [logs, setLogs] = useState<Log[]>([]);
  const [issues, setIssues] = useState<string[] | null>(null);
  const [run, setRun] = useState(false);
  const [split, setSplit] = useState(50);
  const [width, setWidth] = useState(0);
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
    const restore = setTimeout(() => {
      const params = new URLSearchParams(location.search);
      const lab = getExercise(params.get("exercise"));
      setExercise(lab);
      if (lab) setFiles(exercises[lab].files);
      try {
        const o = JSON.parse(
          localStorage.getItem("dev-academy.sandbox.v1") || "null",
        );
        if (o && typeof o === "object") {
          const drafts = lab ? o.labs?.[lab] : o.files;
          if (drafts && keys.every((k) => typeof drafts[k] === "string"))
            setFiles(
              Object.fromEntries(keys.map((k) => [k, cap(drafts[k])])) as Files,
            );
          if (Number.isFinite(o.split) && o.split >= 30 && o.split <= 70)
            setSplit(o.split);
          if (typeof o.source === "string") setSource(cap(o.source));
          if (typeof o.stdin === "string") setStdin(o.stdin.slice(0, 8192));
          if (typeof o.devops === "string") setDevops(cap(o.devops));
        }
      } catch {
        /* Tampered or unavailable storage must not block editing. */
      }
      const requested = lab
        ? "frontend"
        : ["sum-pair", "count-positive"].includes(params.get("exercise") ?? "")
          ? "cpp"
          : params.get("track");
      if (
        requested === "cpp" ||
        requested === "frontend" ||
        requested === "devops"
      )
        setMode(requested);
      setLoaded(true);
    }, 0);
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
      clearTimeout(restore);
      window.removeEventListener("message", onMessage);
    };
  }, []);
  useEffect(() => {
    if (!loaded) return;
    const id = setTimeout(() => {
      try {
        const previous =
          JSON.parse(localStorage.getItem("dev-academy.sandbox.v1") || "{}") ||
          {};
        const draft = exercise
          ? { ...previous, labs: { ...previous.labs, [exercise]: files } }
          : { ...previous, files };
        localStorage.setItem(
          "dev-academy.sandbox.v1",
          JSON.stringify({ ...draft, source, stdin, devops, split }),
        );
      } catch {
        /* Storage is optional. */
      }
    }, 160);
    return () => clearTimeout(id);
  }, [files, source, stdin, devops, loaded, exercise, split]);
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
                onChange={(e) => setSplit(Number(e.target.value))}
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
                      onClick={() => setFile(k)}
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
                  <button type="button" onClick={() => setWidth(0)}>
                    Компьютер
                  </button>
                  <button type="button" onClick={() => setWidth(768)}>
                    Планшет
                  </button>
                  <button type="button" onClick={() => setWidth(390)}>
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
                        setWidth(
                          Math.min(1920, Math.max(0, Number(e.target.value))),
                        )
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
                    onChange={(e) => setStdin(e.target.value.slice(0, 8192))}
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
                value={devops}
                onChange={(v) => setDevops(cap(v))}
              />
            </div>
            <DevOpsLab />
          </>
        )}
      </div>
    </section>
  );
}
