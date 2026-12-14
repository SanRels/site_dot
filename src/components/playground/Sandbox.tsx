"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useDraft, SaveStatus } from "../studio/Draft";
import {
  BookOpen,
  Braces,
  Check,
  Cpu,
  Lightbulb,
  Terminal,
} from "lucide-react";
import Editor from "./Editor";
import DevOpsLab from "./DevOpsLab";
import CppLab from "./CppLab";
import { useAcademy } from "@/components/studio/Studio";
import { exercises, getExercise, evaluateExercise } from "./exercises";
import { type Files, starter } from "./preview";
import Workbench, { keys, Screen, Divider, type WebLayout } from "./Workbench";
import { cppIndex } from "@/content/cpp-index";
import { useExecution, diagnostic } from "./useExecution";
import css from "./sandbox.module.css";

const tabs = [
  { id: "cpp", name: "C++", Icon: Cpu },
  { id: "frontend", name: "Фронтенд", Icon: Braces },
  { id: "devops", name: "DevOps", Icon: Terminal },
] as const;
type Mode = (typeof tabs)[number]["id"];
const example =
  '#include <iostream>\n\nint main() {\n  int x = 0;\n  if (std::cin >> x) std::cout << x * 2 << "\\n";\n}';
const cap = (s: string) => s.slice(0, 32000);
type Runtime = {
  available: boolean;
  reason?: string;
  phase?: string;
  standards?: string[];
  stdout?: string;
  stderr?: string;
  exitCode?: number | null;
  durationMs?: number;
  timedOut?: boolean;
  outputLimited?: boolean;
};

type Layout = WebLayout & { mode: Mode; standard?: "c++17" | "c++20" };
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
    (v.height === undefined ||
      (Number.isInteger(v.height) && v.height >= 0 && v.height <= 1600)) &&
    (v.explorer === undefined || typeof v.explorer === "boolean") &&
    (v.standard === undefined ||
      v.standard === "c++17" ||
      v.standard === "c++20") &&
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
  const cppLab = cppIndex.some(({ id }) => id === lab) ? lab : null;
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
  const { standard = "c++20" } = preferences.value;
  const [drag, resize] = useState<number | null>(null);
  const split = drag ?? preferences.value.split;
  const update = (patch: Partial<Layout>) =>
    preferences.change((prev) => ({ ...prev, ...patch }), true);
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
  const checkNo = useRef(0);
  function invalidate() {
    checkNo.current++;
    setChecking(false);
    setReport(null);
  }
  const [runtime, setRuntime] = useState<Runtime | null>(null);
  const { result, busy, notice, execute, clear } =
    useExecution<Runtime>("/api/runtime");
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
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
              clear();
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
                clear();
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
        data-guided={Boolean(
          (mode === "frontend" && exercise) || (mode === "cpp" && selected),
        )}
      >
        {mode === "frontend" ? (
          <>
            {exercise && (
              <section
                className={`${css.panel} ${css.brief}`}
                aria-labelledby="exercise-title"
              >
                <div className={css.briefHeading}>
                  Упражнение
                  <Link href={"/learn/frontend/" + exercises[exercise].lesson}>
                    <BookOpen size={16} aria-hidden="true" />К уроку
                  </Link>
                </div>
                <h2 id="exercise-title">{exercises[exercise].title}</h2>
                <ol>
                  {exercises[exercise].objectives.map((o) => (
                    <li key={o}>{o}</li>
                  ))}
                </ol>
                <div className={css.actions}>
                  <button
                    type="button"
                    className={css.check}
                    disabled={checking}
                    onClick={async () => {
                      const current = ++checkNo.current;
                      setChecking(true);
                      try {
                        const found = await evaluateExercise(exercise, files);
                        if (checkNo.current !== current) return;
                        setReport(found);
                        if (!found.length) {
                          try {
                            await setPrefs({ ["lab_" + exercise]: true });
                          } catch {
                            /* Local verdict remains available. */
                          }
                        }
                      } catch {
                        if (checkNo.current === current)
                          setReport([
                            "Проверка не завершилась. Попробуй ещё раз.",
                          ]);
                      } finally {
                        if (checkNo.current === current) setChecking(false);
                      }
                    }}
                  >
                    <Check size={16} aria-hidden="true" />
                    {checking ? "Проверяю…" : "Проверить упражнение"}
                  </button>
                  <button
                    type="button"
                    disabled={hint >= exercises[exercise].hints.length}
                    aria-controls="exercise-hints"
                    onClick={() => setHint((x) => x + 1)}
                  >
                    <Lightbulb size={16} aria-hidden="true" />
                    Следующая подсказка
                  </button>
                </div>
                <div className={css.verdict} aria-live="polite">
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
                <div id="exercise-hints" aria-live="polite">
                  {hint > 0 && (
                    <ol className={css.hints} aria-label="Подсказки">
                      {exercises[exercise].hints.slice(0, hint).map((h) => (
                        <li key={h}>{h}</li>
                      ))}
                    </ol>
                  )}
                </div>
                <p className={css.muted}>
                  Это проверка в браузере, а не скрытая серверная оценка.
                </p>
              </section>
            )}
            <Workbench
              files={files}
              layout={preferences.value}
              update={update}
              change={(file, v) => {
                invalidate();
                setFiles((o) => ({ ...o, [file]: cap(v) }));
              }}
              reset={() => {
                invalidate();
                setHint(0);
                const start = exercise ? exercises[exercise].files : starter;
                setFiles(start);
                return start;
              }}
            />
          </>
        ) : mode === "cpp" ? (
          <>
            <div className={css.cppBrief}>
              <CppLab
                source={source}
                selected={selected}
                onSelect={(id) => {
                  select(id);
                  rememberSelection("cpp", id);
                  clear();
                }}
                loadStarter={(v) => {
                  clear();
                  setSource(v);
                }}
                runnerReady={!!runtime?.available}
              />
              <p className={css.muted}>
                {runtime === null
                  ? "Проверяю доступность исполнителя…"
                  : runtime.available
                    ? "Изолированный исполнитель доступен."
                    : "Без изолированного исполнителя запуск выключен."}
              </p>
            </div>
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
                <div className={css.viewTitle}>
                  <strong>main.cpp</strong>
                  <span> / {standard.toUpperCase()}</span>
                </div>
                <Editor
                  key="cpp"
                  language="cpp"
                  value={source}
                  onChange={(v) => {
                    clear();
                    setSource(cap(v));
                  }}
                />
                <div className={css.actions}>
                  {runtime?.standards
                    ?.filter((s) => s === "c++17" || s === "c++20")
                    .map((s) => (
                      <button
                        type="button"
                        key={s}
                        disabled={busy}
                        aria-pressed={standard === s}
                        onClick={() => {
                          clear();
                          update({ standard: s });
                        }}
                      >
                        {s.toUpperCase()}
                      </button>
                    ))}
                  {!selected && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (
                          confirm(
                            "Заменить программу и ввод стартовым примером?",
                          )
                        ) {
                          clear();
                          cpp.change({ source: example, stdin: "" });
                        }
                      }}
                    >
                      Восстановить пример
                    </button>
                  )}
                </div>
              </Screen>
              <Divider
                value={split}
                commit={(split) => update({ split })}
                resize={resize}
              />
              <div className={css.panel}>
                <label>
                  Стандартный ввод
                  <textarea
                    rows={4}
                    disabled={busy}
                    value={stdin}
                    onChange={(e) => {
                      clear();
                      cpp.change({
                        source,
                        stdin: e.target.value.slice(0, 8192),
                      });
                    }}
                  />
                </label>
                <div className={css.actions}>
                  {(["compile", "run"] as const).map((a) => (
                    <button
                      type="button"
                      key={a}
                      disabled={busy || !runtime?.available}
                      onClick={() =>
                        void execute({
                          language: "cpp",
                          source,
                          stdin,
                          standard,
                          action: a,
                        })
                      }
                    >
                      {a === "compile"
                        ? "Скомпилировать"
                        : "Скомпилировать и запустить"}
                    </button>
                  ))}
                </div>
                {busy && (
                  <button type="button" className={css.cancel} onClick={clear}>
                    Запросить остановку
                  </button>
                )}
                <div aria-live="polite">
                  {notice ||
                    (busy ? (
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
                        {result.phase === "compile" &&
                          result.exitCode !== 0 &&
                          result.stderr && <p>{diagnostic(result.stderr)}</p>}
                        {result.phase === "run" && result.exitCode !== 0 && (
                          <p>
                            Программа завершилась с ошибкой. Сверь стандартный
                            ввод с ожидаемым форматом.
                          </p>
                        )}
                      </>
                    ) : (
                      (result?.reason ?? runtime?.reason ?? "")
                    ))}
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
                <div className={css.viewTitle}>
                  <strong>notes.sh</strong>
                  <span> / черновик</span>
                </div>
                <Editor
                  key="devops"
                  language="shell"
                  value={shell.value}
                  onChange={(v) => shell.change(cap(v))}
                />
              </Screen>
              <Divider
                value={split}
                commit={(split) => update({ split })}
                resize={resize}
              />
              <DevOpsLab />
            </div>
          </>
        )}
      </div>
    </section>
  );
}
