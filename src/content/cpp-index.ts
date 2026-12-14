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
  {
    id: "range-sum",
    lesson: "cpp-prefix",
    title: "Суммы по запросам",
    description: "Ответь на серию запросов с полуоткрытыми границами.",
  },
  {
    id: "balance-index",
    lesson: "cpp-prefix",
    title: "Равновесие нагрузки",
    description: "Найди первый элемент с равными суммами слева и справа.",
  },
  {
    id: "best-window",
    lesson: "cpp-window",
    title: "Самый загруженный интервал",
    description:
      "Сохрани самое раннее максимальное окно даже для отрицательных значений.",
  },
  {
    id: "rolling-threshold",
    lesson: "cpp-window",
    title: "Окна с тревогами",
    description: "Подсчитай все окна с нужным количеством превышений.",
  },
  {
    id: "match-brackets",
    lesson: "cpp-stack",
    title: "Проверка вложенности",
    description: "Найди позицию первой неправильно закрытой скобки в строке.",
  },
  {
    id: "undo-history",
    lesson: "cpp-stack",
    title: "История редактора",
    description:
      "Добавляй символы и отменяй изменения с обработкой пустой истории.",
  },
  {
    id: "ticket-line",
    lesson: "cpp-queue",
    title: "Ограниченная очередь заявок",
    description:
      "Прими или отклони заявку, затем обслужи самого раннего клиента.",
  },
  {
    id: "round-robin",
    lesson: "cpp-queue",
    title: "Планировщик по кругу",
    description:
      "Смоделируй выполнение задач до завершения без потери очередности.",
  },
  {
    id: "fewest-steps",
    lesson: "cpp-bfs",
    title: "Маршрут между станциями",
    description:
      "Найди кратчайший путь в невзвешенном неориентированном графе.",
  },
  {
    id: "group-count",
    lesson: "cpp-bfs",
    title: "Группы связанных узлов",
    description:
      "Подсчитай компоненты связности с учётом изолированных вершин.",
  },
] as const;
