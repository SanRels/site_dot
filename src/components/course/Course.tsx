import Link from "next/link";
import {
  courseBlocks,
  courseHref,
  courseNames,
  courseTracks,
  locateCourseBlock,
  modulesFor,
  type CourseTrack,
} from "@/content/course";
import type { CourseModule } from "@/content/course/types";
import { manualWorks, workHref, publicReference } from "@/content/manuals";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Braces,
  CodeXml,
  Terminal,
} from "lucide-react";
import { Inline, Explanation } from "@/components/manuals/Notation";
import {
  Checks,
  CourseCompletion,
  PracticeCheck,
  PracticeReveal,
} from "./Checks";
import { CppMemory, NetworkPath } from "./TechnicalVisual";
import WebCourseVisual from "./WebCourseVisual";
import { ExampleCode } from "./ExampleCode";
import { ReadingPosition } from "./ReadingPosition";
import css from "./course.module.css";

const info = {
  cpp: {
    icon: Braces,
    description:
      "От первой программы и типов до памяти, объектов и подготовки к работам.",
    lab: "Лабораторные и сквозной проект",
  },
  frontend: {
    icon: CodeXml,
    description:
      "HTML, CSS и JavaScript с нуля. Две вузовские дисциплины остаются раздельными.",
    lab: "Работы по фронтенду и ИТ",
  },
  devops: {
    icon: Terminal,
    description:
      "От выпусков и Linux до развёртывания, наблюдаемости и диагностики в локальном Kubernetes.",
    lab: "Архив прежнего маршрута DevOps",
  },
};
function Crumb({
  track,
  module,
}: {
  track: CourseTrack;
  module?: CourseModule;
}) {
  return (
    <nav className={css.crumbs} aria-label="Путь в программе">
      <Link href="/course" className="textlink">
        <ArrowLeft size={17} aria-hidden />
        Все направления
      </Link>
      {module && (
        <Link href={courseHref(track)} className="textlink">
          {courseNames[track]}
        </Link>
      )}
      {module && (
        <Link href={courseHref(track, module.id)} className="textlink">
          {module.title}
        </Link>
      )}
    </nav>
  );
}
export function CourseHome() {
  return (
    <div className={css.root}>
      <header className={css.intro}>
        <div className={css.eyebrow}>DEV ACADEMY · КУРСЫ</div>
        <h1>Учись последовательно</h1>
        <p>
          Выбери одно направление и начни с первого блока. Сначала теория и
          разобранный пример, затем вопросы и самостоятельная практика.
        </p>
      </header>
      <div className={css.catalog}>
        {courseTracks.map((track) => {
          const { icon: Icon, description } = info[track];
          const modules = modulesFor(track);
          return (
            <article className={css.catalogCard} key={track}>
              <div className={css.eyebrow}>
                <Icon size={20} aria-hidden /> {modules.length} модулей
              </div>
              <h2>{courseNames[track]}</h2>
              <p>{description}</p>
              <Link className="btn primary" href={courseHref(track)}>
                Открыть программу <ArrowRight size={17} aria-hidden />
              </Link>
            </article>
          );
        })}
      </div>
      <article className={css.catalogCard}>
        <h2>Методички и прежние материалы</h2>
        <p>
          Условия вузовских работ и прежний прогресс не удалены. Новые проверки
          курса ведутся отдельно.
        </p>
        <div className={css.actions}>
          <Link className="btn" href="/manuals">
            Методички и архив
          </Link>
          <Link className="btn" href="/learn">
            Справочник
          </Link>
        </div>
      </article>
    </div>
  );
}
export function CourseOverview() {
  return (
    <section
      className={css.root + " " + css.catalogCard}
      aria-label="Прогресс новой программы"
    >
      <h2>Проверки новой программы</h2>
      <p>
        Открытие блока не считается результатом. Ниже только успешно пройденные
        проверки понимания; первые занятия прежнего справочника считаются
        отдельно.
      </p>
      <div className={css.catalog}>
        {courseTracks.map((track) => (
          <div key={track} data-track={track} className={css.completion}>
            <Link href={courseHref(track)} className="textlink">
              {courseNames[track]}
            </Link>
            <CourseCompletion
              track={track}
              blocks={courseBlocks(track).map(({ block, href }) => ({
                id: block.id,
                title: block.title,
                href,
              }))}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
export function CourseMap({
  track,
  module,
}: {
  track: CourseTrack;
  module?: CourseModule;
}) {
  const modules = module ? [module] : modulesFor(track);
  return (
    <div className={css.root} data-track={track}>
      <Crumb track={track} />
      <header className={css.intro}>
        <div className={css.eyebrow}>
          {module ? courseNames[track] : "УЧЕБНЫЙ МАРШРУТ"}
        </div>
        <h1>{module?.title ?? courseNames[track]}</h1>
        <p>{module?.goal ?? info[track].description}</p>
        {module?.note && <p className={css.note}>{module.note}</p>}
        <div className={css.actions}>
          <Link className="btn" href={"/manuals/" + track}>
            {info[track].lab}
          </Link>
          <Link className="btn" href={"/review?track=" + track}>
            Карточки направления
          </Link>
        </div>
      </header>
      <CourseCompletion
        key={track}
        track={track}
        blocks={courseBlocks(track).map(({ block, href }) => ({
          id: block.id,
          title: block.title,
          href,
        }))}
      />
      <section className={css.modules} data-index={!module} aria-label="Модули">
        {modules.map((m, i) => (
          <article className={css.catalogCard} key={m.id}>
            <div className={css.eyebrow}>
              {module ? "ТЕМАТИЧЕСКИЕ БЛОКИ" : "МОДУЛЬ " + (i + 1)}
            </div>
            {!module && (
              <h2>
                <Link href={courseHref(track, m.id)}>{m.title}</Link>
              </h2>
            )}
            {!module && <p>{m.goal}</p>}
            <ol className={css.moduleLinks}>
              {m.blocks.map((b) => (
                <li key={b.id}>
                  <Link
                    className="textlink"
                    href={courseHref(track, m.id, b.id)}
                  >
                    {b.title}
                  </Link>
                </li>
              ))}
            </ol>
            {module && <Sources module={m} />}
          </article>
        ))}
      </section>
    </div>
  );
}
function Sources({ module }: { module: CourseModule }) {
  const safe = (module.sources ?? []).flatMap(({ title, url }) => {
    const checked = publicReference(url);
    return checked ? [{ title, url: checked }] : [];
  });
  return safe.length ? (
    <details>
      <summary>Документация для углубления</summary>
      <ul>
        {safe.map(({ title, url }) => (
          <li key={url}>
            <a href={url}>{title}</a>
          </li>
        ))}
      </ul>
    </details>
  ) : null;
}
type Located = NonNullable<ReturnType<typeof locateCourseBlock>>;
export function CourseLesson({
  track,
  entry,
  mentor,
}: {
  track: CourseTrack;
  entry: Located;
  mentor?: (content: React.ReactNode) => React.ReactNode;
}) {
  const { module, block, position } = entry;
  const items = courseBlocks(track),
    previous = items[position - 1],
    next = items[position + 1];
  const works = (block.workIds ?? []).flatMap((id) =>
    manualWorks.filter((w) => w.id === id && w.track === track),
  );
  const content = (
    <div className={css.lesson}>
      <article className={css.phases}>
        <section
          className={css.phase}
          id="theory"
          aria-labelledby="course-theory-title"
        >
          <div className={css.eyebrow}>01 · ТЕОРИЯ</div>
          <h2 id="course-theory-title">Разберись, как это работает</h2>
          {block.theory.map((text, i) => (
            <Explanation
              key={i}
              text={text}
              language={block.example.language}
            />
          ))}
          {block.visual === "network-path" && <NetworkPath />}
          {block.visual === "cpp-memory" && <CppMemory blockId={block.id} />}
          {block.visual === "cpp-arrays" && (
            <CppMemory arrays blockId={block.id} />
          )}
          {(block.visual === "web-box" ||
            block.visual === "web-flex" ||
            block.visual === "web-grid") && (
            <WebCourseVisual id={block.visual} />
          )}
        </section>
        <section
          className={css.phase}
          id="example"
          aria-labelledby="course-example-title"
        >
          <div className={css.eyebrow}>02 · ПРИМЕР</div>
          <h2 id="course-example-title">Посмотри на рабочий пример</h2>
          <ExampleCode
            language={block.example.language}
            code={block.example.code}
          />
          <ol>
            {block.example.steps.map((step, i) => (
              <li key={i}>
                <Inline text={step} />
              </li>
            ))}
          </ol>
          <p>
            <strong>Ожидаемый результат:</strong>{" "}
            <Inline text={block.example.result} />
          </p>
          <Link className="textlink" href={"/sandbox?track=" + track}>
            Открыть песочницу {courseNames[track]}{" "}
            <ArrowRight size={17} aria-hidden />
          </Link>
        </section>
        <Checks
          key={block.id}
          track={track}
          block={block.id}
          checks={block.checks.map(({ question, options }) => ({
            question,
            options,
          }))}
        />
        <PracticeReveal
          key={block.id + "-practice"}
          task={block.practice.task}
          hints={block.practice.hints}
          criteria={block.practice.criteria}
          solution={block.practice.solution}
          language={block.example.language}
        >
          {block.practice.verify && (
            <PracticeCheck
              key={block.id + "-verify"}
              track={track}
              block={block.id}
              prompt={block.practice.verify.prompt}
            />
          )}
        </PracticeReveal>
        <section className={css.phase} id="next">
          <div className={css.eyebrow}>05 · РАЗБОР ОШИБОК</div>
          <h2>Что чаще всего идёт не так</h2>
          <ul>
            {block.mistakes.map((line, i) => (
              <li key={i}>
                <Inline text={line} />
              </li>
            ))}
          </ul>
          <Sources module={module} />
          {!!works.length && (
            <div className="stack">
              <strong>Связанные работы по методичкам</strong>
              {works.map((work) => (
                <Link className="textlink" key={work.id} href={workHref(work)}>
                  <BookOpen size={16} aria-hidden />
                  {work.title}
                </Link>
              ))}
            </div>
          )}
          <nav className={css.prevNext} aria-label="Соседние блоки">
            {previous && (
              <Link className="btn" href={previous.href}>
                Назад: {previous.block.title}
              </Link>
            )}
            {next && (
              <Link className="btn primary" href={next.href}>
                Далее: {next.block.title}
              </Link>
            )}
          </nav>
        </section>
      </article>
      <nav className={css.contents} aria-label="Оглавление блока">
        <strong>В этом блоке</strong>
        {[
          ["theory", "Теория"],
          ["example", "Разобранный пример"],
          ["checks", "Проверка"],
          ["practice", "Самостоятельно"],
          ["next", "Ошибки и следующий шаг"],
        ].map(([id, title]) => (
          <a key={id} className="textlink" href={"#" + id}>
            {title}
          </a>
        ))}
        <Link href={"/review?track=" + track} className="textlink">
          Карточки направления
        </Link>
      </nav>
    </div>
  );
  return (
    <div className={css.root} data-track={track}>
      <Crumb track={track} module={module} />
      <header className={css.intro}>
        <div className={css.eyebrow}>
          {module.title} · БЛОК {position + 1} ИЗ {items.length}
        </div>
        <h1>{block.title}</h1>
        <p>{block.goal}</p>
        {block.intro && <p>{block.intro}</p>}
        <ReadingPosition key={block.id} id={block.id} />
        {previous && (
          <p>
            Перед этим:{" "}
            <Link className={css.inlineLink} href={previous.href}>
              {previous.block.title}
            </Link>
            .
          </p>
        )}
      </header>
      {mentor ? mentor(content) : content}
    </div>
  );
}
