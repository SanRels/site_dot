"use client";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CodeXml,
  Cpu,
  Terminal,
  ExternalLink,
  Copy,
  GraduationCap,
  ChevronRight,
} from "lucide-react";
import { tracks, type Track } from "@/content/catalog";
import {
  findWork,
  publicReference,
  subjects,
  subjectHref,
  workHref,
  worksOf,
  type Subject,
} from "@/content/manuals";
import { practice } from "@/content/manuals/devops";
import type { ManualWork } from "@/content/manuals/types";
import { labs } from "../studio/PracticeLabs";
import { useAcademy } from "../studio/Studio";
import { useDraft, SaveStatus } from "../studio/Draft";
import { useJournal, Roadmap, Environment, Knowledge } from "./Journal";
import { CourseMap } from "./CourseMap";
import { workTag } from "./course-map";
import { Preparation } from "./Preparation";
import { StudyBridge } from "./StudyBridge";
import { WebBridge } from "./WebBridge";
import { Explanation, Inline, languageName } from "./Notation";
import css from "./manuals.module.css";

const icons = { cpp: Cpu, frontend: CodeXml, devops: Terminal };
const captions = {
  cpp: "От указателей к работе с памятью. Сквозной проект вынесен в отдельный маршрут.",
  frontend: "Две дисциплины, два маршрута. Начни с HTML и CSS в любом из них.",
  devops:
    "Самостоятельный маршрут от основ Linux до развёртывания в Kubernetes. Вне университетского зачёта.",
};

function Reference({ url }: { url: string }) {
  const href = publicReference(url);
  return href ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="textlink"
    >
      Источник · {new URL(href).hostname}
      <ExternalLink aria-hidden size={15} />
    </a>
  ) : null;
}

function Snippet({ code, language }: { code: string; language: string }) {
  const [message, set] = useState("");
  return (
    <div className="codebox">
      <div className="row spread">
        <strong>{languageName(language)}</strong>
        <button
          type="button"
          className="textlink"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              set("Скопировано.");
            } catch {
              set("Выдели и скопируй текст вручную.");
            }
          }}
        >
          <Copy aria-hidden size={16} />
          Копировать
        </button>
      </div>
      <pre tabIndex={0} aria-label={languageName(language)}>
        <code>{code}</code>
      </pre>
      <small aria-live="polite">{message}</small>
    </div>
  );
}

function LinuxExtras() {
  return (
    <section className="stack">
      <h2>Дополнительно · Linux</h2>
      <p>
        Это необязательные тренировки в отдельном терминале Linux. Запускай из
        корня проекта Dev Academy. Выбирай действия по номерам, не вводи команды
        оболочки в меню. Команды: <code>hint</code> — подсказка,{" "}
        <code>check</code> — проверка, <code>reset</code> — начать заново,{" "}
        <code>quit</code> — выход. Результат в академии не сохраняется.
      </p>
      <div className="duo">
        {practice.map((p) => (
          <article className="stack panel" key={p.title}>
            <h3>{p.title}</h3>
            <p>
              <Inline text={p.prompt} />
            </p>
            <Snippet code={p.command} language="Терминал" />
            <Reference url={p.reference} />
          </article>
        ))}
      </div>
      <Link href="/practice#terminal-labs" className="textlink">
        Практикум в терминале Linux вне зачёта
        <ArrowRight size={17} aria-hidden />
      </Link>
    </section>
  );
}

function SubjectPath({ subject }: { subject: Subject }) {
  const list = worksOf(subject);
  const own = subject.track === "devops";
  const Icon = icons[subject.track];
  return (
    <article className={css.path} aria-labelledby={"subject-" + subject.id}>
      <Link href={subjectHref(subject)} className={css.destination}>
        <div className="row">
          <Icon size={24} aria-hidden />
          <span className="kicker">
            {list.length
              ? (own ? "Занятий: " : "Работ: ") + list.length
              : "Нет подтверждённых работ"}
          </span>
        </div>
        <h3 id={"subject-" + subject.id}>{subject.title}</h3>
        <p>{subject.intro}</p>
        <strong className="row">
          {own ? "К дорожной карте" : "Открыть карту курса"}{" "}
          <ArrowRight size={18} aria-hidden />
        </strong>
      </Link>
      {list.length > 0 && (
        <div className={css.starts}>
          <h4>С чего начнём</h4>
          <ol>
            {list.slice(0, 3).map((w) => (
              <li key={w.id}>
                {own ? (
                  <div>
                    <strong>{w.title}</strong>
                    <p>{w.independent?.goal}</p>
                  </div>
                ) : (
                  <Link href={workHref(w)} prefetch={false}>
                    <span>{workTag(w)}</span>
                    <strong>{w.title}</strong>
                    <ChevronRight className="push" size={17} aria-hidden />
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
    </article>
  );
}

export function Manuals({
  track,
  subject,
  work,
}: {
  track?: Track["id"];
  subject?: Subject;
  work?: ManualWork;
}) {
  const { settings } = useAcademy();
  const recent = findWork(settings.lastLesson);
  const selection = subjects.filter((s) => s.track === track);
  const list = subject ? worksOf(subject) : [];
  const up =
    subject && work
      ? subjectHref(subject)
      : subject
        ? "/manuals/" + track
        : "/manuals";
  const trackName = tracks.find((t) => t.id === track)?.title;
  const title =
    work?.title ?? subject?.title ?? trackName ?? "Программа обучения";
  const intro =
    subject?.intro ??
    (track
      ? captions[track]
      : "Выбери направление и дисциплину. В каждой работе сначала разберём теорию на примере, затем перейдём к заданию и вопросам для защиты.");
  return (
    <div className={"stack " + css.root} data-track={track}>
      <div className={"row spread " + css.top}>
        {track ? (
          <Link className="textlink" href={up}>
            <ArrowLeft size={17} aria-hidden />
            {work ? subject?.title : subject ? trackName : "Программа обучения"}
          </Link>
        ) : (
          <span className="row kicker">
            <GraduationCap size={22} aria-hidden />
            Учебные маршруты
          </span>
        )}
        <Link href={track ? "/learn/" + track : "/learn"} className="textlink">
          <BookOpen size={17} aria-hidden />
          Справочник
        </Link>
      </div>
      {track === "devops" && (
        <aside
          className="panel stack"
          aria-label="Архив прежней программы DevOps"
        >
          <strong>Архив курса DevOps</strong>
          <p>
            Прежние материалы, журнал и отметки сохранены. Для последовательного
            обучения используй новую программу. Отметки старых работ не
            засчитываются в ней автоматически.
          </p>
          <Link className="textlink" href="/course/devops">
            Перейти в новый курс DevOps <ArrowRight size={17} aria-hidden />
          </Link>
        </aside>
      )}
      {subject && subject.id !== "devops" && !work && list.length ? (
        <CourseMap
          id={subject.id}
          title={subject.title}
          recent={recent}
          list={list}
        />
      ) : (
        <>
          <header className="heading">
            <h1>{title}</h1>
            <p>
              {work ? (
                <>
                  {work.independent ? (
                    <>
                      {work.independent.module} · {work.source.label}
                    </>
                  ) : (
                    <>
                      {work.source.label} · {work.source.locator}
                    </>
                  )}
                </>
              ) : (
                intro
              )}
            </p>
          </header>
          {!work && (
            <Link
              className="btn primary"
              href={track ? "/course/" + track : "/course"}
            >
              {track === "devops"
                ? "Открыть новый курс DevOps"
                : "Учебные блоки нового курса"}
            </Link>
          )}
          {recent &&
            !work &&
            (!track ||
              (recent.track === track &&
                (!subject || recent.discipline === subject.id))) && (
              <Link href={workHref(recent)} className="resume">
                <span>Продолжить</span>
                <strong>{recent.title}</strong>
                <ArrowRight size={18} aria-hidden />
              </Link>
            )}
          {!track ? (
            <div className="courseGrid">
              {tracks.map(({ id, title }) => {
                const Icon = icons[id];
                return (
                  <Link
                    key={id}
                    href={"/manuals/" + id}
                    data-track={id}
                    className={"course panel " + css.track}
                  >
                    <div className="row">
                      <Icon size={28} aria-hidden />
                      <ArrowRight size={21} className="push" aria-hidden />
                    </div>
                    <h2>{title}</h2>
                    <p>{captions[id]}</p>
                    <div className={css.subjects}>
                      {subjects
                        .filter((s) => s.track === id)
                        .map((s) => (
                          <div key={s.id}>
                            <strong>{s.title}</strong>
                            <small>
                              {worksOf(s).length
                                ? (s.track === "devops"
                                    ? "Занятий: "
                                    : "Работ: ") + worksOf(s).length
                                : "Нет подтверждённых работ"}
                            </small>
                          </div>
                        ))}
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : !subject ? (
            <section className="stack" aria-labelledby="study-paths">
              <h2 id="study-paths">
                {track === "devops" ? "Личный маршрут" : "Дисциплины"}
              </h2>
              <div className={css.routes}>
                {selection.map((s) => (
                  <SubjectPath key={s.id} subject={s} />
                ))}
              </div>
            </section>
          ) : work ? (
            work.independent ? (
              <Independent key={work.id} work={work} list={list} />
            ) : (
              <Work key={work.id} work={work} list={list} />
            )
          ) : (
            <>
              {track === "devops" && list.length ? (
                <Roadmap list={list} />
              ) : (
                <section className="stack panel">
                  <h2>Пока нет материалов</h2>
                  <p>
                    Нет подтверждённых методических материалов для этой
                    дисциплины.
                  </p>
                  <Link className="btn" href={"/learn/" + track}>
                    Открыть справочник
                    <ArrowRight size={17} aria-hidden />
                  </Link>
                </section>
              )}
              {track === "devops" && <LinuxExtras />}
            </>
          )}
        </>
      )}
    </div>
  );
}

type RecordDraft = { checks: string[]; draft: string; attempts?: number[] };
function validDraft(value: unknown) {
  const v = value as RecordDraft | null;
  return (
    !!v &&
    typeof v.draft === "string" &&
    v.draft.length <= 32000 &&
    (v.attempts === undefined ||
      (Array.isArray(v.attempts) &&
        v.attempts.length <= 1000 &&
        v.attempts.every(
          (a) => Number.isSafeInteger(a) && a >= 0 && a < 10,
        ))) &&
    Array.isArray(v.checks) &&
    v.checks.every((c) => typeof c === "string")
  );
}

type WorkProps = { work: ManualWork; list: ManualWork[] };
function Independent({ work, list }: WorkProps) {
  const book = useJournal();
  if (!book.ready) return <SaveStatus drafts={[book]} />;
  const missing = list
    .slice(
      0,
      list.findIndex((w) => w.id === work.id),
    )
    .find((w) => !book.value.completed.some((row) => row.id === w.id));
  if (missing)
    return (
      <section className="panel stack">
        <h2>Вначале заверши предыдущее занятие</h2>
        <p>Проверь результат практики и подтверди, что понял материал.</p>
        <Link className="btn primary" href={workHref(missing)}>
          {missing.title}
        </Link>
      </section>
    );
  return <Work work={work} list={list} book={book} />;
}

function Work({
  work,
  list,
  book,
}: WorkProps & { book?: ReturnType<typeof useJournal> }) {
  const ops = work.independent;
  const [open, enter] = useState(!ops);
  const completed =
    book?.value.completed.some((row) => row.id === work.id) &&
    !book.error &&
    book.status === "Сохранено в SQLite";
  const [count, show] = useState(0);
  const draft = useDraft<RecordDraft>(
    "mw_" + work.id,
    { checks: [], draft: "" },
    validDraft,
  );
  const index = list.findIndex((w) => w.id === work.id),
    previous = list[index - 1],
    next = list[index + 1];
  const lab = labs.find(
    (l) => l.id === work.exerciseId && l.track === work.track,
  );
  const marked = work.criteria.filter((c) =>
    draft.value.checks.includes(c),
  ).length;
  return (
    <>
      <div className={open ? css.columns : "article"}>
        <article className="stack">
          <section className="stack panel">
            {ops && (
              <>
                <h2>Цель занятия</h2>
                <p>
                  <Inline text={ops.goal} />
                </p>
              </>
            )}
            <h2>Теория</h2>
            {!!work.prerequisites.length && (
              <div className="hint">
                <strong>Что пригодится</strong>
                <ul>
                  {work.prerequisites.map((p) => (
                    <li key={p}>
                      <Inline text={p} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <Explanation text={work.theory} language={work.example.language} />
            {ops && (
              <>
                <h3>Как это применяют в команде</h3>
                <Explanation
                  text={ops.workplace}
                  language={work.example.language}
                />
                <Reference url={work.source.locator} />
              </>
            )}
            {["cpp-11", "cpp-project-11", "cpp-12", "cpp-project-12"].includes(
              work.id,
            ) && <Preparation resize={work.id.endsWith("-12")} />}
            {work.track === "cpp" && <StudyBridge workId={work.id} />}
            {work.track === "frontend" && <WebBridge workId={work.id} />}
          </section>
          {book && ops && (
            <Environment
              book={book}
              required={ops.tools}
              open={open}
              enter={enter}
            />
          )}
          {open && (
            <>
              <section className="stack panel">
                <h3>
                  {ops ? "Практическая демонстрация" : "Разбор на примере"}
                </h3>
                <Snippet
                  language={work.example.language}
                  code={work.example.code}
                />
                {ops && (
                  <>
                    <h3>Как читать команды</h3>
                    <ul>
                      {ops.commands.map((c) => (
                        <li key={c}>
                          <Inline text={c} />
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </section>
              <section className="stack panel">
                <h2>Практика</h2>
                <Explanation
                  text={work.task}
                  language={work.example.language}
                />
                {count > 0 && (
                  <ol aria-live="polite">
                    {work.hints.slice(0, count).map((h) => (
                      <li key={h}>
                        <Inline text={h} />
                      </li>
                    ))}
                  </ol>
                )}
                {count < work.hints.length && (
                  <button
                    className="btn"
                    type="button"
                    onClick={() => show((n) => n + 1)}
                  >
                    Открыть подсказку
                  </button>
                )}
                {lab && (
                  <div className="stack hint">
                    <strong>Тренажёр: {lab.title}</strong>
                    <p>
                      {work.track === "cpp"
                        ? "Для нового решения выбери «Загрузить стартовый код». Это заменит черновик упражнения. В изолированной среде Podman тесты сравнивают вывод, а не способ работы с памятью."
                        : "Проверяются только условия тренажёра, не вся работа."}
                    </p>
                    <Link
                      className="textlink"
                      href={"/sandbox?exercise=" + encodeURIComponent(lab.id)}
                    >
                      Открыть тренажёр с проверкой
                      <ArrowRight aria-hidden size={17} />
                    </Link>
                  </div>
                )}
                {work.extra && (
                  <details className={css.prep}>
                    <summary>Дополнительная практика</summary>
                    <div className="stack">
                      <p>
                        <Inline text={work.extra.prompt} />
                      </p>
                      <Reference url={work.extra.reference} />
                    </div>
                  </details>
                )}
              </section>
              <section className="stack panel">
                {ops && (
                  <>
                    <h2>Типичные ошибки и диагностика</h2>
                    <ul>
                      {ops.diagnostics.map((t) => (
                        <li key={t}>
                          <Inline text={t} />
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <h2>{ops ? "Контрольные вопросы" : "Вопросы для защиты"}</h2>
                <ol>
                  {work.questions.map((q) => (
                    <li key={q}>
                      <Inline text={q} />
                    </li>
                  ))}
                </ol>
                {ops && (
                  <>
                    <h3>Краткий конспект</h3>
                    <Explanation
                      text={ops.summary}
                      language={work.example.language}
                    />
                  </>
                )}
              </section>
            </>
          )}
        </article>
        {open && (
          <aside className={"stack panel " + css.notebook}>
            <h2>Самопроверка</h2>
            <p>
              Отмечено: {marked} из {work.criteria.length}. Это личный список,
              не зачёт и не отправка работы.
            </p>
            {work.criteria.map((c) => (
              <label key={c} className="checkline">
                <input
                  type="checkbox"
                  checked={draft.value.checks.includes(c)}
                  disabled={!draft.ready}
                  onChange={(event) => {
                    const checked = event.currentTarget.checked;
                    draft.change(
                      (v) => ({
                        ...v,
                        checks: checked
                          ? [...v.checks, c]
                          : v.checks.filter((k) => k !== c),
                      }),
                      true,
                    );
                  }}
                />
                <Inline text={c} />
              </label>
            ))}
            <label>
              <strong>Черновик решения</strong>
              <textarea
                className="field"
                rows={6}
                disabled={!draft.ready}
                placeholder="Запиши идею, код или ответы для защиты"
                maxLength={32000}
                value={draft.value.draft}
                onChange={(e) => {
                  const text = e.currentTarget.value;
                  draft.change((v) => ({ ...v, draft: text }));
                }}
              />
            </label>
            <SaveStatus drafts={[draft]} />
            <Link
              className="textlink"
              href={"/mentor?work=" + encodeURIComponent(work.id)}
            >
              Обсудить с наставником <ArrowRight size={16} aria-hidden />
            </Link>
            {ops ? (
              <p>
                Выполняй задание в своём учебном окружении. Не сохраняй токены,
                пароли и личные данные в черновике.
              </p>
            ) : (
              <>
                <Link
                  className="btn primary"
                  href={"/sandbox?track=" + work.track}
                >
                  Открыть песочницу
                  <ArrowRight aria-hidden size={16} />
                </Link>
                <small>
                  Код из черновика не выполняется и не заменяет файлы песочницы.
                  Для запуска скопируй его в редактор.
                </small>
              </>
            )}
          </aside>
        )}
      </div>
      {open && draft.ready && (
        <Knowledge
          id={work.id}
          attempts={draft.value.attempts ?? []}
          saveAttempt={(option) =>
            draft.change(
              (v) => ({
                ...v,
                attempts: [...(v.attempts ?? []), option].slice(-1000),
              }),
              true,
            )
          }
          book={book}
          recorded={
            marked === work.criteria.length &&
            !!draft.value.draft.trim() &&
            !draft.error &&
            draft.status === "Сохранено в SQLite"
          }
        />
      )}
      <nav className="row spread" aria-label="Другие работы">
        {previous && (
          <Link className="textlink" href={workHref(previous)}>
            <ArrowLeft aria-hidden size={17} />
            {previous.title}
          </Link>
        )}
        {next && (!book || completed) && (
          <Link className="textlink" href={workHref(next)}>
            {next.title}
            <ArrowRight aria-hidden size={17} />
          </Link>
        )}
      </nav>
    </>
  );
}
