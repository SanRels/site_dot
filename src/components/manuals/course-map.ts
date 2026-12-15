import type { ManualWork } from "../../content/manuals/types";

type Phase = { until: number; title: string; outcome: string };
type Route = { goal: string; phases: Phase[] };
export type Mapped = Exclude<ManualWork["discipline"], "devops">;

// Boundaries use the same teaching sequence as Previous/Next, not the lab
// number. For example, the first independent JS task follows mobile layout.
export const courses: Record<Mapped, Route> = {
  it: {
    goal: "Сохранишь первый проект в Git, сверстаешь страницу и научишься менять её с помощью JavaScript.",
    phases: [
      {
        until: 40,
        title: "От идеи к странице",
        outcome: "Подготовь проект и собери первую карточку на HTML и CSS.",
      },
      {
        until: 65,
        title: "Стили и сетки",
        outcome:
          "Раздели страницу на области и настрой вёрстку для разных экранов.",
      },
      {
        until: 82,
        title: "Взаимодействие с пользователем",
        outcome: "Проверь доступность страницы, обработай клик и ввод данных.",
      },
      {
        until: Infinity,
        title: "Данные, графика и отладка",
        outcome: "Научись менять интерфейс и искать причину ошибки в браузере.",
      },
    ],
  },
  frontend: {
    goal: "Соберёшь сайт из шести связанных страниц, добавишь адаптивную вёрстку и опубликуешь результат.",
    phases: [
      {
        until: 3,
        title: "Структура сайта",
        outcome: "Свяжи страницы ссылками и задай общий стиль.",
      },
      {
        until: 6,
        title: "Вёрстка и формы",
        outcome: "Перенеси макет из Figma и проверь сайт на трёх ширинах.",
      },
      {
        until: Infinity,
        title: "От клика до публикации",
        outcome: "Добавь движение, настрой поведение и проверь готовый сайт.",
      },
    ],
  },
  algorithms: {
    goal: "Научишься изменять данные по адресу, управлять памятью и создавать собственные классы.",
    phases: [
      {
        until: 12,
        title: "Адреса и память",
        outcome:
          "Разберись, на какой объект указывает переменная и кто его освобождает.",
      },
      {
        until: Infinity,
        title: "Классы и объекты",
        outcome: "Проследи путь объекта от создания до уничтожения.",
      },
    ],
  },
  "cpp-project": {
    goal: "Разовьёшь свою консольную программу от поиска записи до приложения из нескольких файлов. Вариант сверь по журналу.",
    phases: [
      {
        until: 13,
        title: "Модель данных",
        outcome: "Научись искать записи и увеличивать размер каталога.",
      },
      {
        until: 16,
        title: "Правила и типы",
        outcome:
          "Управляй жизненным циклом объектов и проверяй данные на входе.",
      },
      {
        until: Infinity,
        title: "Сборка приложения",
        outcome: "Объедини разные типы записей и собери проект с нуля.",
      },
    ],
  },
};

export function coursePhases(id: Mapped, list: ManualWork[]) {
  const { phases } = courses[id];
  return phases
    .map((phase, i) => ({
      ...phase,
      works: list.filter(
        (w) =>
          w.order > (phases[i - 1]?.until ?? -Infinity) &&
          w.order <= phase.until,
      ),
    }))
    .filter((phase) => phase.works.length);
}

export function workTag(w: ManualWork) {
  const kind =
    w.discipline === "cpp-project"
      ? "Этап"
      : w.id.startsWith("it-self-")
        ? "СР"
        : "ЛР";
  const number = Number(w.id.split("-").at(-1));
  return kind + " №" + (Number.isInteger(number) ? number : w.order);
}
