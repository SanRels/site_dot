export type SearchEntry = {
  href: string;
  title: string;
  category: string;
  text: string;
};

const normalize = (s: string) =>
  s.normalize("NFKC").toLocaleLowerCase("ru").replaceAll("ё", "е");

export function indexEntries(entries: SearchEntry[]) {
  return entries.map((entry) => {
    const title = normalize(entry.title);
    return {
      entry,
      title,
      haystack: `${title} ${normalize(entry.category)} ${normalize(entry.text)}`,
    };
  });
}

export function searchEntries(
  index: ReturnType<typeof indexEntries>,
  raw: string,
) {
  const phrase = normalize(raw).trim().replace(/\s+/g, " ");
  if (!phrase) return index.map(({ entry }) => entry);
  const terms = [...new Set(phrase.split(" "))];
  return index
    .filter(({ haystack }) => terms.every((term) => haystack.includes(term)))
    .sort((a, b) => score(b.title) - score(a.title))
    .map(({ entry }) => entry);

  function score(title: string) {
    return (
      (title.includes(phrase) ? 10 : 0) +
      terms.filter((term) => title.includes(term)).length
    );
  }
}

export const navigation: SearchEntry[] = [
  {
    href: "/learn",
    title: "Все направления",
    category: "Раздел",
    text: "roadmap маршрут курсы cpp web ops",
  },
  {
    href: "/sandbox",
    title: "Песочница",
    category: "Раздел",
    text: "sandbox IDE Monaco код редактор C++ HTML CSS JS терминал",
  },
  {
    href: "/practice",
    title: "Практика",
    category: "Раздел",
    text: "exercises задачи упражнения",
  },
  {
    href: "/practice#terminal-labs",
    title: "Занятия в терминале Linux",
    category: "Практика · DevOps",
    text: "labs лаборатории Git chmod журнал gzip backup восстановление",
  },
  {
    href: "/projects",
    title: "Проекты",
    category: "Раздел",
    text: "projects портфолио capstone",
  },
  {
    href: "/progress",
    title: "Прогресс",
    category: "Раздел",
    text: "progress аналитика статистика попытки",
  },
  {
    href: "/notes",
    title: "Заметки",
    category: "Раздел",
    text: "notes конспекты Markdown",
  },
  {
    href: "/review",
    title: "Карточки",
    category: "Раздел",
    text: "flashcards повторение spaced repetition",
  },
  {
    href: "/mentor",
    title: "Локальный наставник",
    category: "Раздел",
    text: "Ollama AI ИИ local модели",
  },
  {
    href: "/settings",
    title: "Настройки",
    category: "Раздел",
    text: "settings backup тёмная тема резервные копии восстановление",
  },
];
