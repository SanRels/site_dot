"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  ReactNode,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CodeXml,
  BookOpen,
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
  const response = await fetch("/api/" + path, {
    method,
    headers: data === undefined ? {} : { "content-type": "application/json" },
    body: JSON.stringify(data),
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
  { href: "/learn", title: "Обучение", Icon: BookOpen },
  { href: "/practice", title: "Практика", Icon: PanelsTopLeft },
  { href: "/sandbox", title: "Песочница", Icon: TerminalSquare },
  { href: "/projects", title: "Проекты", Icon: Boxes },
  { href: "/progress", title: "Прогресс", Icon: ChartNoAxesColumn },
  { href: "/notes", title: "Заметки", Icon: NotebookPen },
  { href: "/review", title: "Карточки", Icon: Layers3 },
  { href: "/mentor", title: "Наставник", Icon: Sparkles },
  { href: "/settings", title: "Настройки", Icon: Settings2 },
];
export function Studio({ children }: { children: ReactNode }) {
  const path = usePathname(),
    router = useRouter();
  const [store, setStore] = useState(empty),
    [error, setError] = useState(""),
    [ready, setReady] = useState(false);
  const [menu, setMenu] = useState(false);
  const focus =
    store.settings.focus === true &&
    (path.startsWith("/learn/") || path === "/sandbox");
  const reload = useCallback(async () => {
    try {
      const snapshot = await api<Snapshot>("state");
      setStore(snapshot);
      setError("");
      setReady(true);
    } catch (e) {
      setError(reason(e));
    }
  }, []);
  const setPrefs = useCallback(async (settings: Preferences) => {
    try {
      await api("state", { settings });
      setStore((s) => ({ ...s, settings: { ...s.settings, ...settings } }));
      setError("");
      return true;
    } catch (e) {
      setError(reason(e));
      return false;
    }
  }, []);
  useEffect(() => {
    const handle = window.setTimeout(() => void reload(), 0);
    return () => clearTimeout(handle);
  }, [reload]);
  useLayoutEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        router.push("/search");
        setMenu(false);
      }
      if (e.key === "Escape" && !e.defaultPrevented) {
        if (focus) void setPrefs({ focus: false });
        setMenu(false);
      }
    }
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  }, [router, focus, setPrefs]);
  const p = store.settings;
  useEffect(() => {
    document.documentElement.style.fontSize =
      p.scale === "large" ? "112.5%" : p.scale === "small" ? "93.75%" : "100%";
  }, [p.scale]);
  const selected = (href: string) =>
    path === href || (href === "/learn" && path.startsWith("/learn/"));
  const close = () => {
    setMenu(false);
  };
  return (
    <Context.Provider value={{ ...store, reload, setPrefs, ready }}>
      <MotionConfig reducedMotion={p.still ? "always" : "user"}>
        <div
          className="studio"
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
                  <CodeXml size={29} strokeWidth={2.6} />
                  Dev Academy
                </Link>
                <nav className="pill" aria-label="Основное меню">
                  {links.slice(1, 5).map(({ href, title }) => (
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
              {(focus || path.startsWith("/learn/") || path === "/sandbox") && (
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
