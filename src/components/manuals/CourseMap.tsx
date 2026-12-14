import Link from "next/link";
import {
  ArrowRight,
  BookMarked,
  Braces,
  CodeXml,
  Compass,
  GitBranch,
  Layers,
  LayoutGrid,
  MousePointer2,
  Network,
  PanelsTopLeft,
  Pointer,
  ScanSearch,
  Shapes,
  Sparkles,
} from "lucide-react";
import { workHref, type Subject } from "@/content/manuals";
import type { ManualWork } from "@/content/manuals/types";
import { courses, coursePhases, workTag, type Mapped } from "./course-map";
import { Preparation } from "./Preparation";
import WebPrimer from "../studio/WebPrimer";
import css from "./map.module.css";

const symbols = {
  it: [GitBranch, LayoutGrid, MousePointer2, ScanSearch],
  frontend: [CodeXml, PanelsTopLeft, Sparkles],
  algorithms: [Pointer, Shapes],
  "cpp-project": [Layers, Network, Braces],
};

export function CourseMap({
  id,
  title,
  list,
  recent,
}: {
  id: Mapped;
  title: Subject["title"];
  list: ManualWork[];
  recent?: ManualWork;
}) {
  const phases = coursePhases(id, list);
  const previous = list.find((w) => w.id === recent?.id);
  const first = previous ?? list[0];
  return (
    <div data-map={id} className={css.map}>
      <header className={css.hero}>
        <div>
          <h1>{title}</h1>
          <p>{courses[id].goal}</p>
        </div>
        <Link className={"btn primary " + css.start} href={workHref(first)}>
          {previous ? "Продолжить" : "Начать"} · {workTag(first)}
          <ArrowRight aria-hidden size={18} />
        </Link>
      </header>
      <div className={css.overview}>
        <div className={css.legend}>
          <Compass aria-hidden size={20} />
          <strong>Карта курса</strong>
          {id === "it" ? (
            <>
              <span>ЛР · лабораторные</span>
              <span>СР · самостоятельные</span>
            </>
          ) : (
            <span>
              {id === "cpp-project" ? "Этапов" : "Лабораторных"}: {list.length}
            </span>
          )}
        </div>
        {id === "algorithms" && <Preparation />}
        {(id === "it" || id === "frontend") && (
          <WebPrimer key={id} discipline={id} />
        )}
      </div>
      <div className={css.phases} data-columns={phases.length}>
        {phases.map(({ title, outcome, works }, i) => {
          const Symbol = symbols[id][i] ?? BookMarked;
          return (
            <section
              className={css.phase}
              key={title}
              aria-labelledby={"phase-" + i}
            >
              <header>
                <span className={css.glyph}>
                  <Symbol aria-hidden size={24} strokeWidth={1.7} />
                </span>
                <div>
                  <small>Модуль {String(i + 1).padStart(2, "0")}</small>
                  <h2 id={"phase-" + i}>{title}</h2>
                </div>
              </header>
              <p>{outcome}</p>
              <ol>
                {works.map((w) => (
                  <li key={w.id}>
                    <Link
                      href={workHref(w)}
                      data-last={previous === w}
                      prefetch={false}
                    >
                      <span
                        className={css.tag}
                        data-self={w.id.startsWith("it-self-")}
                      >
                        {workTag(w)}
                      </span>
                      <span>
                        {w.title}
                        {previous === w && <small>Открыто последним</small>}
                      </span>
                      <ArrowRight aria-hidden size={16} />
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>
      {id === "it" && (
        <p className={css.note}>
          Нет подтверждённых материалов ИСПС: лабораторные №5, 9–12 и
          самостоятельные №2, 10 и 11. Их нет в этом маршруте.
        </p>
      )}
    </div>
  );
}
