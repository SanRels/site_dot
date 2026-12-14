import { works as cpp } from "./cpp";
import { works as web } from "./frontend";
import { works as ops } from "./devops";
import type { ManualWork } from "./types";

export type Subject = {
  id: ManualWork["discipline"];
  track: ManualWork["track"];
  title: string;
  intro: string;
};

export const subjects: Subject[] = [
  {
    id: "algorithms",
    track: "cpp",
    title: "Введение в программирование и алгоритмы",
    intro:
      "Начни с указателей: выясни, где живёт объект и как изменить его по адресу.",
  },
  {
    id: "cpp-project",
    track: "cpp",
    title: "Сквозной проект C++",
    intro:
      "Отдельный маршрут для консольного приложения. Проверь свой вариант по журналу.",
  },
  {
    id: "it",
    track: "frontend",
    title: "Информационные технологии и программирование",
    intro:
      "С нуля: как связать HTML и CSS, выбрать элемент и изменить его оформление.",
  },
  {
    id: "frontend",
    track: "frontend",
    title: "Введение во фронтенд-разработку",
    intro:
      "С нуля: как разметить страницу, оформить её и проверить поведение в браузере.",
  },
  {
    id: "devops",
    track: "devops",
    title: "Самостоятельный DevOps",
    intro:
      "Личный курс с нуля до Kubernetes. Теория, практика на своём компьютере и журнал работы над проектом. Не относится к зачёту в университете.",
  },
];

export const manualWorks: ManualWork[] = [...cpp, ...web, ...ops].sort(
  (a, b) => a.order - b.order,
);

export const subjectHref = (s: Subject) => "/manuals/" + s.track + "/" + s.id;
export const workHref = (w: ManualWork) =>
  "/manuals/" + w.track + "/" + w.discipline + "/" + w.id;
export const worksOf = (s: Subject) =>
  manualWorks.filter((w) => w.track === s.track && w.discipline === s.id);
export const findWork = (href: unknown) =>
  manualWorks.find((w) => workHref(w) === href);

export function publicReference(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password)
      return url.href;
  } catch {
    // Invalid references never become clickable links.
  }
}
