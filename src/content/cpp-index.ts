// Public metadata for navigation. Fixtures stay out of the browser bundle.
export const cppIndex = [
  {
    id: "sum-pair",
    lesson: "cpp-build",
    title: "Сумма двух целых",
    description: "Считай два числа из stdin и выведи результат.",
  },
  {
    id: "count-positive",
    lesson: "cpp-data",
    title: "Посчитай положительные числа",
    description: "Ввод, циклы, сравнение с нулём.",
  },
  {
    id: "split-seconds",
    lesson: "cpp-division",
    title: "Таймер без округления",
    description: "Раздели секунды на полные минуты и остаток.",
  },
  {
    id: "outside-band",
    lesson: "cpp-test-boundary",
    title: "Диапазон датчика",
    description: "Проверь обе границы и отдельное состояние отказа.",
  },
  {
    id: "longest-run",
    lesson: "cpp-streak",
    title: "Длинная серия",
    description: "Найди самый долгий непрерывный отказ датчика.",
  },
  {
    id: "invert-bounds",
    lesson: "cpp-lifetime",
    title: "Поправь границы",
    description: "Переставь элементы двух пар при помощи функции со ссылками.",
  },
  {
    id: "sample-span",
    lesson: "cpp-runtime-size",
    title: "Размах показаний",
    description:
      "Вычисли разность экстремумов или сообщи об отсутствии данных.",
  },
  {
    id: "most-frequent",
    lesson: "cpp-aggregate",
    title: "Самый активный узел",
    description: "Сгруппируй события и разреши ничью по номеру узла.",
  },
  {
    id: "first-at-least",
    lesson: "cpp-lower-bound",
    title: "Первое достижение порога",
    description: "Двоичный поиск в упорядоченном диапазоне с повторами.",
  },
  {
    id: "restore-order",
    lesson: "cpp-iterators",
    title: "Очередь по приоритету",
    description:
      "Упорядочь задачи без нарушения исходного порядка при равных приоритетах.",
  },
] as const;
