"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Cpu, CodeXml, Terminal, ArrowRight } from "lucide-react";
import { exerciseIds, exercises } from "../playground/exercises";
import { api, useAcademy } from "./Studio";
import { cppIndex } from "@/content/cpp-index";
import type { Track } from "@/content/catalog";

type Lab = {
  id: string;
  lesson: string;
  title: string;
  description: string;
  track: Track["id"];
};
const names = { cpp: "C++", devops: "DevOps", frontend: "Фронтенд" };
export const labs: Lab[] = [
  ...exerciseIds.map((id) => ({
    id,
    lesson: exercises[id].lesson,
    title: exercises[id].title,
    description: exercises[id].objectives.join(" "),
    track: "frontend" as const,
  })),
  // Keep hidden test cases out of this client-side index.
  ...cppIndex.map((item) => ({ ...item, track: "cpp" as const })),
  {
    id: "devops_incident",
    lesson: "ops-shell",
    title: "Разбор журнала сервиса",
    description: "Linux, shell, диагностика по логам.",
    track: "devops",
  },
];
export const labHref = (lab: Lab) =>
  "/sandbox?track=" +
  lab.track +
  (lab.track === "devops" ? "" : "&exercise=" + lab.id);
type Availability = { available: boolean; devopsAvailable: boolean };
export function PracticeLabs({
  lesson,
  grouped = false,
  query = "",
  status = "all",
  track = "all",
}: {
  lesson?: string;
  grouped?: boolean;
  query?: string;
  status?: string;
  track?: string;
}) {
  const { ready, settings } = useAcademy();
  const [runtime, setRuntime] = useState<Availability | null>(null);
  const passed = (l: Lab) => settings["lab_" + l.id] === true;
  const selected = labs.filter(
    (l) =>
      (!lesson || lesson === l.lesson) &&
      (track === "all" || l.track === track),
  );
  const results = selected
    .filter((l) =>
      (l.title + " " + l.description + " " + names[l.track])
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
    .filter(
      (l) =>
        status === "all" ||
        (status === "done" && passed(l)) ||
        (status === "open" && !passed(l)),
    );
  const checkRuntime = results.some((l) => l.track !== "frontend");
  useEffect(() => {
    if (!checkRuntime) return;
    let active = true;
    api<Availability>("runtime")
      .then((data) => {
        if (active) setRuntime(data);
      })
      .catch(() => {
        if (active) setRuntime({ available: false, devopsAvailable: false });
      });
    return () => {
      active = false;
    };
  }, [checkRuntime]);
  if (!results.length) return null;
  const mode = (lab: Lab) => {
    if (lab.track === "frontend") return "Самопроверка в браузере";
    if (!runtime) return "Проверяем среду…";
    if (!(lab.track === "cpp" ? runtime.available : runtime.devopsAvailable))
      return "Запуск недоступен · нужна изолированная среда";
    return lab.track === "cpp"
      ? "Тесты в контейнере"
      : "Проверка состояния контейнера";
  };
  if (grouped) {
    return (
      <section
        className="panel stack labList"
        data-grouped-labs
        aria-label="Практические задания"
      >
        <div className="row spread">
          <h3>Практические задания</h3>
          <span className="kicker">
            {ready ? selected.filter(passed).length : "…"} / {selected.length}{" "}
            пройдено
          </span>
        </div>
        <p>
          Здесь учитываются успешные проверки кода, а не ответы на вопросы.
          Текущий черновик может отличаться от проверенного.
        </p>
        <div data-lab-groups>
          {(["cpp", "frontend", "devops"] as const).map((key) => {
            const active = results.filter((item) => item.track === key);
            if (!active.length) return null;
            const start =
              ready && !query.trim() && status === "all"
                ? active.find((item) => !passed(item))
                : undefined;
            const Icon =
              key === "cpp" ? Cpu : key === "frontend" ? CodeXml : Terminal;
            const row = (lab: Lab) => (
              <Link
                className="labLink"
                data-track={key}
                key={lab.id}
                href={labHref(lab)}
              >
                <span>
                  <strong>{lab.title}</strong>
                  {ready && passed(lab) && <small>Пройдено</small>}
                </span>
                <ArrowUpRight aria-hidden size={16} />
              </Link>
            );
            return (
              <div
                key={key + ":" + status + ":" + track}
                data-lab-group
                data-track={key}
              >
                <h4 className="row">
                  <Icon aria-hidden size={21} />
                  {names[key]}
                  <span className="push">{active.length}</span>
                </h4>
                <small>{mode(active[0])}</small>
                {active.slice(0, query.trim() ? active.length : 3).map(row)}
                {!query.trim() && active.length > 3 && (
                  <details>
                    <summary>Ещё заданий: {active.length - 3}</summary>
                    {active.slice(3).map(row)}
                  </details>
                )}
                {start && (
                  <Link
                    className="textlink"
                    href={labHref(start)}
                    aria-label={"К следующей задаче · " + names[key]}
                  >
                    К следующей задаче <ArrowRight aria-hidden size={16} />
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  }
  return (
    <section className="panel stack labList">
      <div className="row spread">
        <h3>{lesson ? "Задание в песочнице" : "Практические задания"}</h3>
        {!lesson && (
          <span className="kicker">
            {ready ? selected.filter(passed).length : "…"} / {selected.length}{" "}
            пройдено
          </span>
        )}
      </div>
      <p>
        Результаты кода считаются отдельно от ответов на вопросы. Показаны
        сохранённые успешные проверки, а не оценка текущего черновика.
      </p>
      {results.map((lab) => (
        <Link
          className="labLink"
          data-track={lab.track}
          key={lab.id}
          href={labHref(lab)}
        >
          <span>
            <strong>
              {names[lab.track]} · {lab.title}
            </strong>
            <small>
              {ready && passed(lab) ? "Пройдено · " : ""}
              {mode(lab)}
            </small>
          </span>
          <ArrowUpRight size={18} />
        </Link>
      ))}
    </section>
  );
}
