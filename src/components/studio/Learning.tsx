"use client";
import { useState, useEffect, useMemo, useRef, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { isCourseTrack, type CourseTrack } from "@/content/track-scope";
import { ManualProgress } from "./ManualProgress";
import Markdown from "react-markdown";
import {
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Check,
  Cpu,
  CodeXml,
  Terminal,
  NotebookPen,
  Sparkles,
  Bookmark,
  Copy,
  BookOpen,
  Search as SearchIcon,
  X,
  Layers3,
  FolderGit2,
  Compass,
  ListChecks,
  CircleHelp,
  LayoutGrid,
  FileText,
  CheckCheck,
  SquareTerminal,
} from "lucide-react";
import { DeskTitle } from "./Desk";
import css from "./Desk.module.css";
import { kits, checkSummary } from "@/content/project-kits";
import { tracks, projects, type Lesson, type Track } from "@/content/catalog";
import { useDraft, SaveStatus } from "./Draft";
import { Workspace } from "./Workspace";
import { PracticeLabs, labs, labHref } from "./PracticeLabs";
import HomeHero from "@/components/home/HomeHero";
import VisualLab from "@/components/visuals/VisualLab";
import Walkthrough from "@/components/visuals/Walkthroughs";
import { api, reason, useAcademy } from "./Studio";
import {
  manualWorks,
  subjects,
  subjectHref,
  workHref,
} from "@/content/manuals";
import { indexEntries, navigation, searchEntries } from "./search-index";
export const lessons = tracks.flatMap((track) =>
  track.lessons.map((lesson) => ({
    track,
    lesson,
    href: "/learn/" + track.id + "/" + lesson.id,
  })),
);
const icons = { cpp: Cpu, frontend: CodeXml, devops: Terminal };
const names = {
  cpp: "C++",
  frontend: "Фронтенд",
  devops: "DevOps",
  capstone: "Сквозной проект",
};
const index = (n: number) => String(n + 1).padStart(2, "0");
export function Heading({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return <DeskTitle title={title}>{children}</DeskTitle>;
}
export function MarkdownText({ value }: { value: string }) {
  return (
    <div className="prose">
      <Markdown
        skipHtml
        components={{
          img: () => null,
          a: ({ children }) => <span>{children}</span>,
        }}
      >
        {value}
      </Markdown>
    </div>
  );
}
function Meter({ track }: { track: Track }) {
  const { completed, ready } = useAcademy();
  const passed = track.lessons.filter((l) => completed.includes(l.id)).length;
  return (
    <div className="meter">
      <div>
        {ready ? passed : "…"} / {track.lessons.length} зачтено
      </div>
      <progress
        value={ready ? passed : undefined}
        max={track.lessons.length}
        aria-label={"Пройдено: " + track.title}
      />
    </div>
  );
}
function Courses() {
  return (
    <div className="courseGrid">
      {tracks.map((t, i) => {
        const Icon = icons[t.id];
        return (
          <Link
            key={t.id}
            href={"/learn/" + t.id}
            className="panel course"
            data-track={t.id}
          >
            <div className="row">
              <Icon size={28} />
              <span className="kicker">Трек {index(i)}</span>
              <ArrowUpRight className="push" />
            </div>
            <h3>{t.title}</h3>
            <p>{t.description}</p>
            <Meter track={t} />
          </Link>
        );
      })}
    </div>
  );
}
function Continue() {
  const { ready, attempts, completed, settings } = useAcademy();
  if (!ready) return null;
  const last = lessons.find(
    (l) => l.href === settings.lastLesson && !completed.includes(l.lesson.id),
  );
  const next =
    last ??
    lessons.find(
      (l) =>
        l.track.id === attempts[0]?.trackId && !completed.includes(l.lesson.id),
    ) ??
    lessons.find((l) => !completed.includes(l.lesson.id));
  return (
    <Link className="resume" href={next?.href ?? "/review"}>
      <span>
        {next
          ? last || attempts.length
            ? "Продолжить"
            : "Первый урок"
          : "Повторение"}
      </span>
      <strong>{next?.lesson.title ?? "Открыть карточки"}</strong>
      <ArrowRight size={18} />
    </Link>
  );
}
export function Dashboard({ coursesOnly = false }: { coursesOnly?: boolean }) {
  if (!coursesOnly) return <HomeHero />;
  return (
    <div className={"stack " + css.space + " " + css.library}>
      <Heading title="Справочник">
        Уроки и задачи для самостоятельной практики. Прогресс справочника не
        заменяет проверку работ по методичкам.
      </Heading>
      <Link className="textlink" href="/manuals">
        Программа обучения <ArrowRight aria-hidden size={17} />
      </Link>
      <section id="directions" className="stack">
        <div className="row spread">
          <Continue />
        </div>
        <Courses />
      </section>
    </div>
  );
}
function Road({ track, current }: { track: Track; current?: string }) {
  const { completed } = useAcademy();
  return (
    <div className="road">
      {track.lessons.map((l, i) => (
        <Link
          className="unit"
          key={l.id}
          href={"/learn/" + track.id + "/" + l.id}
          aria-current={current === l.id ? "page" : undefined}
        >
          <span className="step">
            {completed.includes(l.id) ? (
              <Check size={18} aria-label="Зачтено" />
            ) : (
              index(i)
            )}
          </span>
          <div>
            <strong>{l.title}</strong>
            {!current && <p>{l.summary}</p>}
          </div>
          {!current && <ArrowUpRight size={19} className="push" />}
        </Link>
      ))}
    </div>
  );
}
export function Roadmap({ track }: { track: Track }) {
  return (
    <div className={"stack " + css.space + " " + css.map} data-track={track.id}>
      <Link className="textlink" href="/learn">
        <ArrowLeft size={17} /> Все направления
      </Link>
      <Heading title={track.title}>{track.description}</Heading>
      <div className="duo">
        <section className="stack panel">
          <h2>Маршрут</h2>
          <Meter track={track} />
          <Road track={track} />
        </section>
        <div className="stack">
          <VisualLab track={track.id} />
          <Link className="btn" href={"/sandbox?track=" + track.id}>
            В песочницу <ArrowRight size={18} />
          </Link>
        </div>
      </div>
    </div>
  );
}
function Task({
  track,
  lesson,
  next,
}: {
  track: Track;
  lesson: Lesson;
  next?: Lesson;
}) {
  const { reload } = useAcademy();
  const [hints, show] = useState(0),
    [choice, choose] = useState(-1),
    [busy, wait] = useState(false),
    [feedback, set] = useState(""),
    [correct, pass] = useState(false);
  const ex = lesson.exercise;
  async function check() {
    wait(true);
    try {
      const result = await api<{ correct: boolean; explanation: string }>(
        "attempt",
        { trackId: track.id, lessonId: lesson.id, choice },
      );
      pass(result.correct);
      set((result.correct ? "Верно! " : "") + result.explanation);
      await reload();
    } catch (e) {
      set(reason(e));
    } finally {
      wait(false);
    }
  }
  return (
    <section id="task" className="stack">
      <h2>Самостоятельная работа</h2>
      <p>{ex.prompt}</p>
      <PracticeLabs lesson={lesson.id} />
      <div className="row">
        <Link className="btn" href={"/sandbox?track=" + track.id}>
          Открыть песочницу <ArrowUpRight size={16} />
        </Link>
        {hints < ex.hints.length && (
          <button className="btn" onClick={() => show((n) => n + 1)}>
            Подсказка {hints + 1} из {ex.hints.length}
          </button>
        )}
      </div>
      {ex.hints.slice(0, hints).map((text) => (
        <p className="hint" key={text}>
          {text}
        </p>
      ))}
      <fieldset className="answers" disabled={busy}>
        <legend>{ex.question}</legend>
        {ex.choices.map((answer, i) => (
          <label key={i}>
            <input
              type="radio"
              name="choice"
              value={i}
              checked={choice === i}
              onChange={() => {
                choose(i);
                set("");
                pass(false);
              }}
            />
            {answer}
          </label>
        ))}
      </fieldset>
      <button
        className="btn primary"
        type="button"
        disabled={busy || choice < 0}
        onClick={check}
      >
        {busy ? "Проверяем…" : "Проверить ответ"}
      </button>
      <div role="status" className={correct ? "correct" : ""}>
        {feedback}
      </div>
      {correct && (
        <Link
          className="textlink"
          href={next ? "/learn/" + track.id + "/" + next.id : "/projects"}
        >
          {next ? "Следующий урок" : "К проектам"} <ArrowRight size={18} />
        </Link>
      )}
    </section>
  );
}
export function LessonView({
  track,
  lesson,
}: {
  track: Track;
  lesson: Lesson;
}) {
  const pos = track.lessons.findIndex((l) => l.id === lesson.id);
  const [copied, copy] = useState("Скопировать");
  return (
    <div className="stack" data-track={track.id}>
      <Link className="textlink" href={"/learn/" + track.id}>
        <ArrowLeft size={17} /> {track.title}
      </Link>
      <Workspace
        track={track}
        lesson={lesson}
        road={<Road track={track} current={lesson.id} />}
      >
        <article className="stack article">
          <div className="kicker">
            Урок {index(pos)} / {track.lessons.length}
          </div>
          <Heading title={lesson.title}>{lesson.summary}</Heading>
          <div className="row">
            <Link href={"/notes?lesson=" + lesson.id} className="textlink">
              <NotebookPen size={17} /> Записать
            </Link>
            <Link href={"/mentor?lesson=" + lesson.id} className="textlink">
              <Sparkles size={17} /> Спросить наставника
            </Link>
            <Link href="#task" className="textlink">
              К заданию
            </Link>
          </div>
          <div className="panel stack">
            <strong>После урока ты сможешь</strong>
            <ul>
              {lesson.objectives.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
            {lesson.prerequisites.map((id) => {
              const prev = lessons.find((l) => l.lesson.id === id);
              return (
                prev && (
                  <Link key={id} href={prev.href} className="textlink">
                    Перед уроком: {prev.lesson.title}
                  </Link>
                )
              );
            })}
          </div>
          <MarkdownText value={lesson.body} />
          {lesson.example && (
            <div className="codebox">
              <div className="row spread">
                <strong>{lesson.example.language}</strong>
                <button
                  className="textlink"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(lesson.example!.code);
                      copy("Скопировано");
                    } catch {
                      copy("Выдели код вручную");
                    }
                  }}
                >
                  <Copy size={16} />
                  {copied}
                </button>
              </div>
              <pre>
                <code>{lesson.example.code}</code>
              </pre>
            </div>
          )}
          <Walkthrough key={lesson.id} lesson={lesson.id} />
          <Task track={track} lesson={lesson} next={track.lessons[pos + 1]} />
        </article>
      </Workspace>
    </div>
  );
}
type CoursePracticeLink = {
  track: CourseTrack;
  href: string;
  title: string;
  module: string;
};
export function Practice({ blocks = [] }: { blocks?: CoursePracticeLink[] }) {
  const raw = useSearchParams().get("track");
  const initial = isCourseTrack(raw) ? raw : "all";
  return <PracticeDesk key={initial} initial={initial} blocks={blocks} />;
}
function PracticeDesk({
  initial,
  blocks,
}: {
  initial: CourseTrack | "all";
  blocks: CoursePracticeLink[];
}) {
  const { completed, settings, setPrefs, attempts } = useAcademy();
  const [filter, select] = useState<string>(initial),
    [status, mark] = useState("all"),
    [q, set] = useState("");
  const [unfolded, expand] = useState(false);
  const [courseOpened, toggleCourse] = useState(false);
  const courseItems = blocks.filter(
    (item) =>
      (filter === "all" || item.track === filter) &&
      (item.title + " " + item.module)
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const practiceSearch = useRef<HTMLInputElement>(null);
  const filtered = lessons.filter(
    ({ lesson: l, track }) =>
      (filter === "all" || filter === track.id) &&
      [l.title, l.summary, l.exercise.prompt]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()) &&
      (status === "all" ||
        (status === "bookmarks"
          ? settings["mark_" + l.id]
          : status === "mistakes"
            ? attempts.some((a) => a.lessonId === l.id && !a.correct)
            : completed.includes(l.id) === (status === "done"))),
  );
  return (
    <div className={"stack " + css.space + " " + css.practice}>
      <Heading title="Практика">
        Сначала попробуй сам. В каждом задании есть последовательные подсказки и
        контрольный вопрос.
      </Heading>
      <section className={css.filters} aria-label="Фильтры практики">
        <div className="row" role="group" aria-label="Направление">
          {["all", ...tracks.map((t) => t.id)].map((k) => (
            <button
              key={k}
              className="btn"
              aria-pressed={k === filter}
              onClick={() => {
                select(k);
                expand(false);
              }}
            >
              {k === "all" ? (
                <LayoutGrid aria-hidden size={17} />
              ) : k === "cpp" ? (
                <Cpu aria-hidden size={17} />
              ) : k === "devops" ? (
                <Terminal aria-hidden size={17} />
              ) : (
                <CodeXml aria-hidden size={17} />
              )}
              {k === "all" ? "Все направления" : names[k as Track["id"]]}
            </button>
          ))}
        </div>
        <div className={css.find}>
          <SearchIcon aria-hidden size={20} />
          <input
            className="field"
            ref={practiceSearch}
            placeholder="Поиск по теме или заданию"
            aria-label="Поиск по теме или заданию"
            value={q}
            onChange={(e) => {
              set(e.target.value);
              expand(false);
            }}
          />
          {q && (
            <button
              className="tool"
              aria-label="Очистить фильтр"
              onClick={() => {
                set("");
                expand(false);
              }}
            >
              <X size={17} aria-hidden />
            </button>
          )}
        </div>
        <div className="row" role="group" aria-label="Состояние задания">
          {Object.entries({
            all: "Все",
            open: "Осталось",
            done: "Зачтено",
            mistakes: "Были ошибки",
            bookmarks: "Закладки",
          }).map(([k, v]) => (
            <button
              key={k}
              className="btn"
              aria-pressed={k === status}
              onClick={() => {
                mark(k);
                expand(false);
              }}
            >
              {v}
            </button>
          ))}
        </div>
      </section>
      {status === "all" && courseItems.length > 0 && (
        <section className="panel stack" aria-label="Практика новой программы">
          <div className="row spread">
            <h2>Практика новой программы</h2>
            <button
              type="button"
              className="btn"
              aria-expanded={courseOpened}
              onClick={() => toggleCourse(!courseOpened)}
            >
              {courseOpened ? "Свернуть" : "Показать блоки"} (
              {courseItems.length})
            </button>
          </div>
          <p>
            Примеры, проверки и задания привязаны к конкретным блокам. Ниже
            отдельно сохранены тренажёры прежней программы.
          </p>
          {courseOpened && (
            <ul>
              {courseItems.map((item) => (
                <li key={item.href}>
                  <Link className="textlink" href={item.href + "#practice"}>
                    {item.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <PracticeLabs grouped query={q} status={status} track={filter} />
      {(filter === "all" || filter === "devops") &&
        status === "all" &&
        !q.trim() && (
          <section
            className="panel stack"
            id="terminal-labs"
            aria-labelledby="terminal-labs-title"
          >
            <h2 id="terminal-labs-title">Четыре занятия в терминале Linux</h2>
            <p>
              Это практикум с настоящими утилитами на учебных файлах. Запускай
              из корня Dev Academy в своём терминале без sudo. Команды ниже
              открывают меню, а проверка не записывает оценку в академию.
            </p>
            {[
              ["logs", "Собрать сводку по журналу ошибок"],
              ["modes", "Настроить права на конфигурацию и отчёт"],
              ["backup", "Сделать и проверить резервную копию"],
              ["git", "Отменить изменение новым коммитом Git"],
            ].map(([id, title]) => (
              <div className="stack" key={id}>
                <h3>{title}</h3>
                <div className="codebox">
                  <pre>
                    <code>{`node examples/devops-labs/main.mjs ${id}`}</code>
                  </pre>
                </div>
              </div>
            ))}
          </section>
        )}
      <div className="row spread">
        <h2>Задания уроков</h2>
        <span className="kicker" role="status">
          Найдено: {filtered.length}
        </span>
      </div>
      <div className={"panel " + (filtered.length ? css.tasks : "stack")}>
        {!filtered.length && (
          <>
            {status === "bookmarks" && !q.trim() && filter === "all" ? (
              <>
                <h3 className="row">
                  <Bookmark size={20} aria-hidden />
                  Как добавить закладку?
                </h3>
                <p>
                  Открой список заданий и нажми на значок закладки справа от
                  названия. Сохранённые задания появятся здесь.
                </p>
              </>
            ) : (
              <p>Заданий с такими условиями нет.</p>
            )}
            <button
              type="button"
              className="btn"
              onClick={() => {
                select("all");
                mark("all");
                set("");
                expand(false);
                practiceSearch.current?.focus();
              }}
            >
              Сбросить фильтры
            </button>
          </>
        )}
        {filtered
          .slice(0, unfolded || q.trim() ? filtered.length : 6)
          .map(({ track, lesson: l, href }) => (
            <div key={l.id} className="unit" data-track={track.id}>
              <Link href={href + "#task"}>
                <span className="kicker">
                  {names[track.id]} ·{" "}
                  {completed.includes(l.id) ? "Зачтено" : "К решению"}
                </span>
                <h3>{l.title}</h3>
                <p>{l.exercise.prompt}</p>
              </Link>
              <button
                className="tool push"
                title="Закладка"
                aria-label={"Закладка: " + l.title}
                aria-pressed={!!settings["mark_" + l.id]}
                onClick={() =>
                  setPrefs({ ["mark_" + l.id]: !settings["mark_" + l.id] })
                }
              >
                <Bookmark size={18} />
              </button>
            </div>
          ))}
      </div>
      {!q.trim() && filtered.length > 6 && (
        <button
          className="btn"
          aria-expanded={unfolded}
          onClick={() => expand(!unfolded)}
        >
          {unfolded
            ? "Свернуть задания"
            : "Показать все задания уроков · " + filtered.length}
        </button>
      )}
    </div>
  );
}
function Evidence() {
  const { attempts, ready } = useAcademy();
  const recent = attempts.slice(0, 200);
  const dates = new Set(
    recent.map((a) => new Date(a.createdAt).toLocaleDateString("ru-RU")),
  );
  const weak = lessons
    .flatMap(({ lesson, href }) => {
      const answers = recent.filter((a) => a.lessonId === lesson.id);
      if (!answers.length || answers[0].correct) return [];
      return [
        {
          title: lesson.title,
          href,
          errors: answers.filter((a) => !a.correct).length,
        },
      ];
    })
    .sort((a, b) => b.errors - a.errors);
  const correct = recent.filter((a) => a.correct).length;
  return (
    <section className="panel stack">
      <h3 className="row">
        <CircleHelp aria-hidden size={21} />
        Разбор контрольных вопросов
      </h3>
      {!ready ? (
        <p>Загружаем ответы…</p>
      ) : !recent.length ? (
        <>
          <p>Ответь хотя бы на один вопрос, чтобы увидеть статистику.</p>
          <Link className="textlink" href="/practice">
            Выбрать задание <ArrowRight size={17} aria-hidden />
          </Link>
        </>
      ) : (
        <>
          <p>
            Попыток: {recent.length} · Дней с ответами: {dates.size}
          </p>
          <strong>
            Верных ответов: {correct} из {recent.length} (
            {Math.round((correct * 100) / recent.length)} %)
          </strong>
          <div
            className="answerHistory"
            role="group"
            aria-label="Последние 20 ответов, новые справа"
          >
            {recent
              .slice(0, 20)
              .reverse()
              .map((a, i) => {
                const title =
                  lessons.find((x) => x.lesson.id === a.lessonId)?.lesson
                    .title ?? "Урок";
                return (
                  <span
                    key={i}
                    role="img"
                    aria-label={(a.correct ? "Верно: " : "Неверно: ") + title}
                    title={title}
                    data-pass={a.correct}
                  >
                    {a.correct ? "✓" : "×"}
                  </span>
                );
              })}
          </div>
          <h3>На повторение</h3>
          {!weak.length && (
            <p>В каждой из недавних тем последний ответ верный.</p>
          )}
          {weak.map((item) => (
            <Link
              className="textlink"
              key={item.href}
              href={item.href + "#task"}
            >
              {item.title} · ошибок: {item.errors}
            </Link>
          ))}
        </>
      )}
    </section>
  );
}
export function Progress({
  courseOverview,
}: { courseOverview?: ReactNode } = {}) {
  const { attempts, completed, ready, settings } = useAcademy();
  const total = lessons.filter((l) => completed.includes(l.lesson.id)).length;
  return (
    <div className={"stack " + css.space + " " + css.progress}>
      <Heading title="Прогресс">
        {ready ? total : "…"} из {lessons.length} опубликованных уроков зачтено
        по контрольным вопросам. Это не оценка профессионального уровня.
      </Heading>
      {courseOverview}
      <ManualProgress />
      <div className={css.metrics}>
        {[
          {
            title: "Уроки справочника",
            Icon: BookOpen,
            count: total,
            max: lessons.length,
            href: "/learn",
          },
          {
            title: "Проверки в песочнице",
            Icon: CheckCheck,
            count: labs.filter((l) => settings["lab_" + l.id] === true).length,
            max: labs.length,
            href: "/practice",
          },
          {
            title: "Этапы проектов",
            Icon: FolderGit2,
            count: projects.reduce(
              (n, p) =>
                n +
                p.milestones.filter(
                  (_, i) => settings["p_" + p.id + "_" + i] === true,
                ).length,
              0,
            ),
            max: projects.reduce((n, p) => n + p.milestones.length, 0),
            href: "/projects",
          },
        ].map(({ title, Icon, count, max, href }) => (
          <Link key={href} href={href} className={css.metric}>
            <div className={css.ring} aria-hidden="true">
              <svg viewBox="0 0 48 48" fill="none" strokeWidth="3.5">
                <circle cx="24" cy="24" r="20" stroke="var(--line)" />
                {ready && max > 0 && count > 0 && (
                  <circle
                    cx="24"
                    cy="24"
                    r="20"
                    transform="rotate(-90 24 24)"
                    pathLength={max}
                    strokeDasharray={count + " " + max}
                    stroke="currentColor"
                    strokeLinecap="round"
                  />
                )}
              </svg>
              <Icon size={22} />
            </div>
            <div>
              <strong>{ready ? count : "…"}</strong> / {max}
              <div>{title}</div>
            </div>
            <ArrowUpRight aria-hidden className="push" size={18} />
          </Link>
        ))}
      </div>
      <div className="row spread">
        <h2>Уроки по направлениям</h2>
        <Continue />
      </div>
      <div className={css.breakdown}>
        {tracks.map((t) => {
          const Icon = icons[t.id];
          return (
            <Link key={t.id} data-track={t.id} href={"/learn/" + t.id}>
              <span className="row">
                <Icon size={20} aria-hidden />
                {t.title}
              </span>
              <Meter track={t} />
            </Link>
          );
        })}
      </div>
      <div className={css.history}>
        <div className="stack">
          <Evidence />
          <h2>Последние попытки</h2>
          <div className="panel">
            {ready && !attempts.length && (
              <p>Здесь появятся ответы на контрольные вопросы.</p>
            )}
            {attempts.slice(0, 30).map((a, i) => {
              const item = lessons.find((l) => l.lesson.id === a.lessonId);
              return (
                item && (
                  <Link href={item.href + "#task"} className="unit" key={i}>
                    <time>{new Date(a.createdAt).toLocaleString("ru-RU")}</time>
                    <strong>{item.lesson.title}</strong>
                    <span className={"push " + (a.correct ? "correct" : "")}>
                      {a.correct ? "Верно" : "Повторить"}
                    </span>
                  </Link>
                )
              );
            })}
          </div>
        </div>
        <PracticeLabs grouped />
      </div>
    </div>
  );
}
function ProjectDraft({ id, title }: { id: string; title: string }) {
  const draft = useDraft(
    "project." + id,
    "",
    (value) => typeof value === "string" && value.length <= 64000,
  );
  return (
    <div className="stack">
      <label>
        Черновик проекта
        <textarea
          className="field"
          rows={5}
          aria-label={"Черновик проекта: " + title}
          maxLength={64000}
          value={draft.value}
          disabled={!draft.ready}
          placeholder="Код, решение или следующий шаг…"
          onChange={(e) => draft.change(e.target.value)}
        />
      </label>
      <SaveStatus drafts={[draft]} />
    </div>
  );
}
function ProjectFile({
  id,
  name,
  starter,
}: {
  id: string;
  name: string;
  starter: string;
}) {
  const draft = useDraft<string>(
    "workfile." + id + "." + name,
    starter,
    (value) => typeof value === "string" && value.length <= 64000,
  );
  const [report, setReport] = useState<{
    raw: string;
    issues: string[];
  } | null>(null);
  const canCheck = id === "capstone-telemetry" && name === "summary.json";
  function download() {
    const link = document.createElement("a");
    const url = URL.createObjectURL(
      new Blob([draft.value], { type: "text/plain;charset=utf-8" }),
    );
    link.href = url;
    link.download = name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  return (
    <div className="stack">
      <label>
        <strong>{name}</strong>
        <textarea
          className="field"
          rows={10}
          value={draft.value}
          maxLength={64000}
          spellCheck={false}
          aria-label={"Файл проекта: " + name}
          disabled={!draft.ready}
          style={{
            fontFamily: "monospace",
            whiteSpace: "pre",
            overflow: "auto",
          }}
          onChange={(event) => {
            draft.change(event.target.value);
            setReport(null);
          }}
        />
      </label>
      <SaveStatus drafts={[draft]} />
      <div className="row">
        <button
          className="btn"
          type="button"
          disabled={!draft.ready}
          onClick={download}
        >
          Скачать файл
        </button>
        <button
          className="btn"
          type="button"
          disabled={!draft.ready || draft.value === starter}
          onClick={() => {
            if (
              confirm("Заменить изменения в " + name + " исходным шаблоном?")
            ) {
              draft.change(starter);
              setReport(null);
            }
          }}
        >
          Вернуть шаблон
        </button>
      </div>
      {canCheck && (
        <>
          <p>
            Вставь JSON-ответ своего сервиса на исходный readings.csv. Проверка
            сверяет только данные, не запускает код и не подтверждает работу
            всего проекта.
          </p>
          <button
            className="btn primary"
            type="button"
            disabled={!draft.ready}
            onClick={() =>
              setReport({ raw: draft.value, issues: checkSummary(draft.value) })
            }
          >
            Сверить сводку
          </button>
          {report && report.raw === draft.value && (
            <div role="status">
              {report.issues.length ? (
                <ul>
                  {report.issues.map((issue) => (
                    <li key={issue}>{issue}</li>
                  ))}
                </ul>
              ) : (
                <strong className="correct">
                  Поля сводки совпали с контрольными значениями обоих устройств.
                </strong>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
function ProjectGuide({ id }: { id: string }) {
  const kit = kits[id];
  const [name, select] = useState(Object.keys(kit.files)[0]);
  const [hint, reveal] = useState(0);
  const [open, toggle] = useState(false);
  return (
    <>
      <button
        className="btn"
        type="button"
        aria-expanded={open}
        aria-controls={"guide-" + id}
        onClick={() => toggle(!open)}
      >
        {open ? "Свернуть мастерскую" : "План и стартовые файлы"}
      </button>
      <div id={"guide-" + id} hidden={!open}>
        {open && (
          <div className="stack">
            {id === "capstone-telemetry" && (
              <details className="stack">
                <summary>Запустить эталон для сверки</summary>
                <p>
                  В терминале, в корне скачанной папки Dev Academy, запусти
                  отдельный пример. Нужен компилятор g++ с поддержкой C++17.
                </p>
                <div className="codebox">
                  <pre>
                    <code>node examples/capstone/main.mjs demo</code>
                  </pre>
                </div>
                <p>
                  Сервис использует свою базу и печатает локальный адрес.
                  Измерения обрабатывает C++, а HTTP обслуживает Node.js. Пример
                  проверяет связку данных, API и интерфейса; контейнеры, прокси
                  и CI ты собираешь отдельно по плану ниже.
                </p>
              </details>
            )}
            <h3>Перед стартом</h3>
            <div className="row">
              {kit.prerequisites.map((key) => {
                const match = lessons.find((item) => item.lesson.id === key);
                return (
                  match && (
                    <Link className="textlink" key={key} href={match.href}>
                      {match.lesson.title}
                    </Link>
                  )
                );
              })}
            </div>
            <h3>План работы</h3>
            <ol
              className="stack"
              style={{ listStyle: "decimal", paddingInlineStart: "1.5rem" }}
            >
              {kit.plan.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <h3>Файлы проекта</h3>
            <p>
              Это заготовки, а не готовая программа. Каждый файл сохраняется
              отдельно. Здесь код не исполняется.
            </p>
            <div
              className="row"
              role="group"
              aria-label="Список файлов проекта"
            >
              {Object.keys(kit.files).map((file) => (
                <button
                  type="button"
                  className="btn"
                  key={file}
                  aria-pressed={name === file}
                  onClick={() => select(file)}
                >
                  {file}
                </button>
              ))}
            </div>
            <ProjectFile
              key={name}
              id={id}
              name={name}
              starter={kit.files[name]}
            />
            {kit.hints.slice(0, hint).map((text) => (
              <p className="hint" key={text}>
                {text}
              </p>
            ))}
            {hint < kit.hints.length && (
              <button
                type="button"
                className="btn"
                onClick={() => reveal(hint + 1)}
              >
                Подсказка {hint + 1} из {kit.hints.length}
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}

export function Projects() {
  const { settings, setPrefs, ready } = useAcademy();
  return (
    <div className={"stack " + css.space + " " + css.projects}>
      <Heading title="Проекты">
        Отметь пройденные этапы после самостоятельной проверки. Они сохраняются
        отдельно от оценок.
      </Heading>
      <div className={css.workshop}>
        <nav className={css.projectMenu} aria-label="Перейти к проекту">
          <h2 className="row">
            <LayoutGrid size={18} aria-hidden />
            Все проекты
          </h2>
          {projects.map((p) => {
            const Icon = p.trackId === "capstone" ? Layers3 : icons[p.trackId];
            const complete = p.milestones.filter(
              (_, i) => settings["p_" + p.id + "_" + i],
            ).length;
            return (
              <a key={p.id} href={"#" + p.id} data-track={p.trackId}>
                <Icon aria-hidden size={20} />
                <span>{p.title}</span>
                <small
                  aria-label={
                    complete + " из " + p.milestones.length + " этапов отмечено"
                  }
                >
                  {ready ? complete : "…"}/{p.milestones.length}
                </small>
              </a>
            );
          })}
        </nav>
        <div className="projectGrid">
          {projects.map((p) => (
            <article
              key={p.id}
              id={p.id}
              className="panel stack"
              data-track={p.trackId}
              style={{
                minWidth: 0,
                scrollMarginTop: "7rem",
                gridColumn: p.trackId === "capstone" ? "1/-1" : undefined,
              }}
            >
              <div className="row spread">
                <div className="kicker">
                  {names[p.trackId]} · {kits[p.id].level}
                </div>
                <div className={css.steps} aria-hidden="true">
                  {p.milestones.map((_, i) => (
                    <span
                      key={i}
                      data-checked={!!settings["p_" + p.id + "_" + i]}
                    />
                  ))}
                </div>
              </div>
              <h2>{p.title}</h2>
              <p>{p.goal}</p>
              <ProjectGuide id={p.id} />
              <h3>
                Самопроверка ·{" "}
                {
                  p.milestones.filter((_, i) => settings["p_" + p.id + "_" + i])
                    .length
                }{" "}
                из {p.milestones.length}
              </h3>
              {["web-catalog", "cpp-readings", "ops-stack"].includes(p.id) && (
                <details>
                  <summary style={{ cursor: "pointer" }}>
                    Тренировка по направлению
                  </summary>
                  <PracticeLabs track={p.trackId} />
                </details>
              )}
              {p.milestones.map((m, i) => {
                const key = "p_" + p.id + "_" + i;
                return (
                  <label className="checkline" key={m}>
                    <input
                      type="checkbox"
                      checked={!!settings[key]}
                      onChange={(e) => setPrefs({ [key]: e.target.checked })}
                    />
                    {m}
                  </label>
                );
              })}
              <h3 className="row">
                <ListChecks aria-hidden size={20} />
                Как проверить
              </h3>
              <ul>
                {p.acceptance.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
              <ProjectDraft id={p.id} title={p.title} />
              <Link href={"/notes?project=" + p.id} className="textlink">
                <NotebookPen size={18} /> Записать решение
              </Link>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
const searchGroups = [
  ["all", "Всё", LayoutGrid],
  ["course", "Программа", BookOpen],
  ["manual", "Методички и архив", FileText],
  ["learn", "Справочник", Compass],
  ["practice", "Практика", SquareTerminal],
  ["project", "Проекты", FolderGit2],
  ["personal", "Личное", NotebookPen],
  ["pages", "Разделы", FileText],
] as const;
type ResultGroup = (typeof searchGroups)[number][0];
function resultGroup(href: string): ResultGroup {
  if (href.startsWith("/manuals/")) return "manual";
  if (href.startsWith("/course/")) return "course";
  if (href.startsWith("/learn/")) return "learn";
  if (href.startsWith("/sandbox?") || href.startsWith("/practice#"))
    return "practice";
  if (href.startsWith("/projects#")) return "project";
  if (href.startsWith("/review?") || href.startsWith("/notes?"))
    return "personal";
  return "pages";
}
const batch = 24;
export function Search({
  courseEntries,
}: {
  courseEntries: {
    href: string;
    title: string;
    category: string;
    text: string;
  }[];
}) {
  const [query, updateQuery] = useState(""),
    [notes, load] = useState<{ title: string; body: string; id: string }[]>([]),
    [cards, setCards] = useState<
      {
        front: string;
        back: string;
        id: string;
        trackId?: CourseTrack | null;
      }[]
    >([]),
    [error, fail] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
  }, []);
  useEffect(() => {
    let alive = true;
    void Promise.allSettled([
      api<{ notes: typeof notes }>("notes"),
      api<{ cards: typeof cards }>("flashcards"),
    ]).then(([n, c]) => {
      if (!alive) return;
      if (n.status === "fulfilled") load(n.value.notes);
      if (c.status === "fulfilled") setCards(c.value.cards);
      if (n.status === "rejected" || c.status === "rejected")
        fail(
          "Часть личных материалов не загрузилась. Уроки и проекты доступны для поиска.",
        );
    });
    return () => {
      alive = false;
    };
  }, []);
  const index = useMemo(
    () =>
      indexEntries([
        ...navigation,
        ...courseEntries,
        {
          href: "/course",
          category: "Раздел",
          title: "Программа обучения",
          text: "методички лабораторные работы практические задания обучение",
        },
        ...subjects.map((s) => ({
          href: subjectHref(s),
          category: "Дисциплина",
          title: s.title,
          text: s.intro,
        })),
        ...manualWorks.map((w) => ({
          href: workHref(w),
          category: w.independent
            ? "Архив DevOps"
            : "Методички · " + names[w.track],
          title: w.title,
          text: [
            w.source.label,
            w.source.locator,
            ...w.prerequisites,
            w.theory,
            w.task,
            w.example.code,
            ...w.questions,
            ...w.criteria,
          ].join(" "),
        })),
        ...labs.map((l) => ({
          href: labHref(l),
          category: "Практика · " + names[l.track],
          title: l.title,
          text: l.description,
        })),
        ...lessons.map(({ track: t, lesson: l, href }) => ({
          href,
          title: l.title,
          category: names[t.id],
          text: [
            t.title,
            l.body,
            l.summary,
            ...l.objectives,
            l.example?.code,
            l.exercise.prompt,
            l.exercise.question,
          ].join(" "),
        })),
        ...projects.map((p) => ({
          href: "/projects#" + p.id,
          title: p.title,
          category: "Проект",
          text: [
            p.goal,
            ...p.milestones,
            ...p.acceptance,
            ...kits[p.id].plan,
            ...Object.keys(kits[p.id].files),
          ].join(" "),
        })),
        ...notes.map((n) => ({
          href: "/notes?id=" + encodeURIComponent(n.id),
          title: n.title,
          category: "Заметка",
          text: n.body,
        })),
        ...cards.map((c) => ({
          href:
            "/review?card=" +
            encodeURIComponent(c.id) +
            "&track=" +
            (c.trackId ?? "personal"),
          title: c.front,
          category: "Карточка",
          text: c.back,
        })),
      ]),
    [notes, cards, courseEntries],
  );
  const [scope, updateScope] = useState<ResultGroup>("all");
  const [limit, setLimit] = useState(batch);
  const grid = useRef<HTMLDivElement>(null);
  function set(value: string) {
    updateQuery(value);
    setLimit(batch);
  }
  function changeScope(value: ResultGroup) {
    updateScope(value);
    setLimit(batch);
  }
  const matches = useMemo(() => searchEntries(index, query), [index, query]);
  const initial = scope === "all" && !query.trim();
  const result = initial
    ? matches.filter((hit) => resultGroup(hit.href) === "pages")
    : scope === "all"
      ? matches
      : matches.filter((hit) => resultGroup(hit.href) === scope);
  return (
    <div className={"stack " + css.space + " " + css.search}>
      <Heading title="Поиск">
        По урокам, заданиям, коду, проектам, заметкам и карточкам
      </Heading>
      <div className={css.find}>
        <SearchIcon size={24} aria-hidden />
        <input
          className="field"
          ref={input}
          type="search"
          aria-label="Поиск по академии"
          value={query}
          maxLength={180}
          onChange={(e) => set(e.target.value)}
          placeholder="Например, vector или поток"
        />
        <kbd aria-hidden="true">Ctrl K</kbd>
      </div>
      <div className={css.scopes} role="group" aria-label="Где искать">
        {searchGroups.map(([key, title, Icon]) => (
          <button
            key={key}
            type="button"
            aria-pressed={scope === key}
            className="btn"
            onClick={() => changeScope(key)}
          >
            <Icon aria-hidden size={16} /> {title}
            <span>
              {key === "all"
                ? matches.length
                : matches.filter((hit) => resultGroup(hit.href) === key).length}
            </span>
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      {initial && (
        <div className={css.ideas}>
          <span>Попробуй найти</span>
          {["Указатели", "CSS Grid", "Git", "Docker"].map((term) => (
            <button
              type="button"
              key={term}
              onClick={() => {
                set(term);
                input.current?.focus();
              }}
            >
              {term}
            </button>
          ))}
        </div>
      )}
      <p role="status">
        {initial
          ? "Быстрый переход к разделам"
          : `Результатов: ${result.length}.`}
        {result.length > limit && ` На экране: ${limit}.`}
      </p>
      {(notes.length === 1000 || cards.length === 1000) && (
        <p>
          Личный поиск охватывает до 1 000 последних заметок и 1 000 ближайших
          карточек.
        </p>
      )}
      {!result.length && (
        <div className="panel stack">
          <h2>Совпадений нет.</h2>
          <p>
            {scope !== "all" && matches.length
              ? "Проверь другие разделы или убери фильтр."
              : "Сократи запрос или проверь написание."}
          </p>
          <button
            type="button"
            className="btn"
            onClick={() => {
              if (!matches.length) set("");
              changeScope("all");
              input.current?.focus();
            }}
          >
            {matches.length ? "Искать везде" : "Сбросить поиск"}
          </button>
        </div>
      )}
      <div ref={grid} className={css.results}>
        {result.slice(0, limit).map((r) => {
          const group = resultGroup(r.href);
          const Icon =
            searchGroups.find(([key]) => key === group)?.[2] ?? FileText;
          return (
            <Link
              className="unit"
              href={r.href}
              key={r.href}
              prefetch={false}
              data-kind={group}
            >
              <Icon aria-hidden size={21} />
              <span>
                <span className="kicker">{r.category}</span>
                <strong>{r.title}</strong>
              </span>
              <ArrowRight aria-hidden className="push" size={18} />
            </Link>
          );
        })}
      </div>
      {result.length > limit && (
        <button
          type="button"
          className="btn"
          onClick={() => {
            setLimit(limit + batch);
            requestAnimationFrame(() => {
              grid.current
                ?.querySelectorAll<HTMLAnchorElement>("a")
                [limit]?.focus();
            });
          }}
        >
          Показать ещё · {Math.min(batch, result.length - limit)}
        </button>
      )}
    </div>
  );
}
