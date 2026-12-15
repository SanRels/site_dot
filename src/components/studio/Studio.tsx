"use client";
import {
  createContext,
  useContext,
  useState,
  useRef,
  Suspense,
  useEffect,
  useLayoutEffect,
  useCallback,
  ReactNode,
} from "react";
import Link from "next/link";
import { findWork, subjects, subjectHref } from "@/content/manuals";
import { tracks } from "@/content/catalog";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BookOpen,
  GraduationCap,
  House,
  PanelsTopLeft,
  TerminalSquare,
  ChartNoAxesColumn,
  NotebookPen,
  Layers3,
  Settings2,
  Sparkles,
  Search,
  Boxes,
  Menu,
  X,
  Minimize2,
  Maximize2,
} from "lucide-react";
import { MotionConfig, motion } from "motion/react";
type Preferences = Record<string, string | boolean | number>;
type Snapshot = {
  completed: string[];
  attempts: {
    lessonId: string;
    trackId: string;
    choice: number;
    correct: boolean;
    createdAt: string;
  }[];
  settings: Preferences;
};
const empty: Snapshot = { completed: [], attempts: [], settings: {} };
type Store = Snapshot & {
  reload: () => Promise<void>;
  setPrefs: (values: Preferences) => Promise<boolean>;
  ready: boolean;
};
const Context = createContext<Store | null>(null);
export function useAcademy() {
  const context = useContext(Context);
  if (!context) throw Error("Студия не загружена");
  return context;
}
export async function api<T>(
  path: string,
  data?: unknown,
  method = data === undefined ? "GET" : "POST",
): Promise<T> {
  const body = JSON.stringify(data);
  const response = await fetch("/api/" + path, {
    method,
    headers: data === undefined ? {} : { "content-type": "application/json" },
    body,
    keepalive: !!body && new Blob([body]).size < 58000,
    cache: "no-store",
  });
  const payload = await response.json();
  if (!response.ok) throw Error(payload.error || "Запрос не выполнен");
  return payload;
}
export function reason(e: unknown) {
  return e instanceof Error &&
    !(e instanceof TypeError) &&
    !(e instanceof SyntaxError)
    ? e.message
    : "Не удалось связаться с локальным сервером.";
}
const links = [
  { href: "/", title: "Главная", Icon: House },
  { href: "/course", title: "Обучение", Icon: GraduationCap },
  { href: "/practice", title: "Практика", Icon: PanelsTopLeft },
  { href: "/sandbox", title: "Песочница", Icon: TerminalSquare },
  { href: "/projects", title: "Проекты", Icon: Boxes },
  { href: "/progress", title: "Прогресс", Icon: ChartNoAxesColumn },
  { href: "/notes", title: "Заметки", Icon: NotebookPen },
  { href: "/review", title: "Карточки", Icon: Layers3 },
  { href: "/mentor", title: "Наставник", Icon: Sparkles },
  { href: "/learn", title: "Справочник", Icon: BookOpen },
  { href: "/settings", title: "Настройки", Icon: Settings2 },
];
// Only internal, known routes can be reopened. A settings import is not a
// trusted navigation target; never pass arbitrary stored strings to the router.
function restorable(route: unknown): route is string {
  if (typeof route !== "string" || route.length > 300) return false;
  // The new route validates the exact track/module/block relationship on entry.
  if (
    /^\/course(?:\/(?:cpp|frontend|devops)(?:\/[a-z0-9-]+){0,2})?$/.test(route)
  )
    return true;
  if (
    route === "/manuals" ||
    tracks.some((t) => route === "/manuals/" + t.id) ||
    subjects.some((s) => route === subjectHref(s)) ||
    findWork(route)
  )
    return true;
  if (
    tracks.some((t) =>
      t.lessons.some((l) => route === "/learn/" + t.id + "/" + l.id),
    )
  )
    return true;
  return /^\/(?:notes|projects|practice|review|mentor|sandbox)(?:\?(?:track|exercise|lesson|project|id|card|session|work)=[a-zA-Z0-9_-]+(?:&(?:track|exercise|lesson|project|id|card|session|work)=[a-zA-Z0-9_-]+)*)?$/.test(
    route,
  );
}
function Session() {
  const { ready, settings, setPrefs } = useAcademy();
  const path = usePathname(),
    query = useSearchParams().toString(),
    router = useRouter();
  const previous = useRef<string | null>(null);
  useEffect(() => {
    if (!ready) return;
    const route = query ? path + "?" + query : path;
    if (previous.current === route) return;
    const initial = previous.current === null;
    previous.current = route;
    if (path === "/") {
      if (initial && !query && restorable(settings.lastSession)) {
        router.replace(settings.lastSession);
      } else if (!initial && settings.lastSession)
        void setPrefs({ lastSession: "" });
      return;
    }
    const lastSession = restorable(route)
      ? route
      : restorable(path)
        ? path
        : null;
    if (lastSession && lastSession !== settings.lastSession) {
      void setPrefs(
        path.startsWith("/learn/") ||
          path.startsWith("/course/") ||
          findWork(path)
          ? { lastSession, lastLesson: path }
          : { lastSession },
      );
    }
  }, [path, query, ready, router, setPrefs, settings.lastSession]);
  return null;
}
export function Studio({ children }: { children: ReactNode }) {
  const path = usePathname(),
    router = useRouter();
  const [store, setStore] = useState(empty),
    [error, setError] = useState(""),
    [ready, setReady] = useState(false);
  const [menu, setMenu] = useState(false);
  const focus =
    store.settings.focus === true &&
    (path.startsWith("/learn/") ||
      path.startsWith("/manuals/") ||
      path.startsWith("/course/") ||
      path === "/sandbox");
  const writes = useRef(Promise.resolve(true));
  const pending = useRef<Preferences>({});
  const sequence = useRef(0);
  const [writeError, fail] = useState("");
  const reload = useCallback(async () => {
    const id = ++sequence.current;
    try {
      // If preferences changed while reading, request a fresh snapshot once
      // its writer settles rather than overwriting the user's latest edit.
      let snapshot: Snapshot;
      for (;;) {
        const previous = writes.current;
        await previous;
        snapshot = await api<Snapshot>("state");
        if (id !== sequence.current) return;
        if (previous === writes.current) break;
      }
      setStore({
        ...snapshot,
        settings: { ...snapshot.settings, ...pending.current },
      });
      setError("");
      setReady(true);
    } catch (e) {
      if (id === sequence.current) setError(reason(e));
    }
  }, []);
  const setPrefs = useCallback((settings: Preferences) => {
    Object.assign(pending.current, settings);
    setStore((s) => ({ ...s, settings: { ...s.settings, ...settings } }));
    const next = writes.current.then(async () => {
      const batch = { ...pending.current };
      if (!Object.keys(batch).length) return true;
      try {
        await api("state", { settings: batch });
        for (const [key, value] of Object.entries(batch))
          if (pending.current[key] === value) delete pending.current[key];
        fail("");
        return true;
      } catch (e) {
        fail("Настройки не сохранены. " + reason(e));
        return false;
      }
    });
    writes.current = next;
    return next;
  }, []);
  useEffect(() => {
    const handle = window.setTimeout(() => void reload(), 0);
    return () => clearTimeout(handle);
  }, [reload]);
  useLayoutEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (
        !e.defaultPrevented &&
        !e.isComposing &&
        !e.altKey &&
        (e.ctrlKey || e.metaKey) &&
        (e.code === "KeyK" || e.key.toLowerCase() === "k")
      ) {
        e.preventDefault();
        if (path === "/search")
          document
            .querySelector<HTMLElement>("main input[type=search]")
            ?.focus();
        else router.push("/search");
        setMenu(false);
      }
      if (e.key === "Escape" && !e.defaultPrevented) {
        if (focus) void setPrefs({ focus: false });
        setMenu(false);
      }
    }
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  }, [path, router, focus, setPrefs]);
  const p = store.settings;
  useEffect(() => {
    document.documentElement.style.fontSize =
      p.scale === "large" ? "112.5%" : p.scale === "small" ? "93.75%" : "100%";
  }, [p.scale]);
  const selected = (href: string) =>
    path === href ||
    ((href === "/learn" || href === "/manuals") && path.startsWith(href + "/"));
  const close = () => {
    setMenu(false);
  };
  return (
    <Context.Provider value={{ ...store, reload, setPrefs, ready }}>
      <Suspense fallback={null}>
        <Session />
      </Suspense>
      <MotionConfig reducedMotion={p.still ? "always" : "user"}>
        <div
          className="studio"
          data-page={path.split("/")[1] || "home"}
          data-theme={p.theme ?? "dark"}
          data-accent={p.accent}
          data-still={!!p.still}
          data-focus={focus}
          data-density={p.density}
        >
          <a className="skip" href="#main">
            К содержанию
          </a>
          <div className="frame">
            {!focus && (
              <header className="mast">
                <Link href="/" className="brand" onClick={close}>
                  <span aria-hidden className="monogram">
                    DA
                  </span>
                  Dev Academy
                </Link>
                <nav className="pill" aria-label="Основное меню">
                  {[...links.slice(0, 5), links[8]].map(({ href, title }) => (
                    <Link
                      aria-current={selected(href) ? "page" : undefined}
                      href={href}
                      key={href}
                    >
                      {selected(href) && (
                        <motion.i
                          transition={{ duration: 0.2 }}
                          layoutId="link"
                        />
                      )}
                      <span>{title}</span>
                    </Link>
                  ))}
                </nav>
                <div className="inline">
                  <Link
                    className="tool"
                    aria-label="Поиск"
                    title="Поиск (Ctrl + K)"
                    onClick={close}
                    href="/search"
                  >
                    <Search size={20} />
                  </Link>
                  <Link
                    className="tool settingsShortcut"
                    href="/settings"
                    title="Настройки"
                    aria-label="Персонализация"
                    onClick={close}
                  >
                    <Settings2 size={20} />
                  </Link>
                  <button
                    className="tool compactMenu"
                    type="button"
                    aria-label={menu ? "Закрыть меню" : "Открыть меню"}
                    aria-expanded={menu}
                    aria-controls="primary"
                    onClick={() => setMenu(!menu)}
                  >
                    {menu ? <X /> : <Menu />}
                  </button>
                </div>
              </header>
            )}
            {!focus && (
              <nav
                id="primary"
                data-open={menu}
                className="rail"
                aria-label="Разделы студии"
              >
                {links.map(({ href, title, Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    onClick={close}
                    aria-current={selected(href) ? "page" : undefined}
                    aria-label={title}
                    title={title}
                  >
                    <Icon size={20} />
                    <span>{title}</span>
                  </Link>
                ))}
              </nav>
            )}
            <main tabIndex={-1} id="main">
              {(focus ||
                path.startsWith("/learn/") ||
                path.startsWith("/manuals/") ||
                path === "/sandbox") && (
                <button
                  type="button"
                  className="tool focusTool"
                  onClick={() => setPrefs({ focus: !focus })}
                  aria-pressed={focus}
                  title={focus ? "Показать меню" : "Режим фокуса"}
                  aria-label={focus ? "Показать меню" : "Режим фокуса"}
                >
                  {focus ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
                </button>
              )}
              {writeError && (
                <div role="alert" className="error">
                  {writeError}{" "}
                  <button
                    type="button"
                    className="btn"
                    onClick={() => void setPrefs({})}
                  >
                    Повторить сохранение
                  </button>
                </div>
              )}
              {error && (
                <div role="alert" className="error">
                  {error}{" "}
                  <button className="btn" onClick={reload}>
                    Повторить
                  </button>
                </div>
              )}
              {children}
            </main>
          </div>
        </div>
      </MotionConfig>
    </Context.Provider>
  );
}
