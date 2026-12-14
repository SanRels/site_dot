"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { exerciseIds, exercises } from "../playground/exercises";
import { api, useAcademy } from "./Studio";
import type { Track } from "@/content/catalog";

type Lab = {
  id: string;
  lesson: string;
  title: string;
  description: string;
  track: Track["id"];
};
const names = { cpp: "C++", devops: "DevOps", frontend: "Фронтенд" };
const frontendLessons = {
  "semantic-card": "web-document",
  "responsive-grid": "web-layout",
};
export const labs: Lab[] = [
  ...exerciseIds.map((id) => ({
    id,
    lesson: frontendLessons[id],
    title: exercises[id].title,
    description: exercises[id].objectives.join(" "),
    track: "frontend" as const,
  })),
  // Keep hidden test cases out of this client-side index.
  {
    id: "sum-pair",
    lesson: "cpp-build",
    title: "Сумма двух целых",
    description: "Считай два числа из stdin и выведи результат.",
    track: "cpp",
  },
  {
    id: "count-positive",
    lesson: "cpp-data",
    title: "Посчитай положительные числа",
    description: "Ввод, циклы, сравнение с нулём.",
    track: "cpp",
  },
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
  query = "",
  status = "all",
  track = "all",
}: {
  lesson?: string;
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
