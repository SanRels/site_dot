import { type ReactNode } from "react";
import {
  BookOpen,
  ClipboardList,
  Layers3,
  FolderGit2,
  TrendingUp,
  Search,
  Settings2,
  NotebookPen,
  MessageCircleCode,
  type LucideIcon,
} from "lucide-react";
import css from "./Desk.module.css";

const desks: Record<string, [LucideIcon, string]> = {
  Заметки: [NotebookPen, "Личная библиотека"],
  Карточки: [Layers3, "Интервальное повторение"],
  Поиск: [Search, "Поиск на устройстве"],
  Настройки: [Settings2, "Рабочее пространство"],
  "Локальный наставник": [MessageCircleCode, "Ollama · На этом компьютере"],
  Практика: [ClipboardList, "Тренажёры и задачи"],
  Прогресс: [TrendingUp, "Итоги занятий"],
  Проекты: [FolderGit2, "Проектная мастерская"],
  Справочник: [BookOpen, "Библиотека уроков"],
};
export function DeskTitle({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  const entry = Object.hasOwn(desks, title) ? desks[title] : null;
  if (!entry)
    return (
      <div className="heading">
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
    );
  const [Icon, category] = entry;
  return (
    <header className={css.title}>
      <div className={css.badge} aria-hidden="true">
        <Icon strokeWidth={1.6} size={33} />
      </div>
      <div className="heading">
        <div className="kicker">{category}</div>
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
      <svg
        className={css.wave}
        viewBox="0 0 425 130"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
      >
        {Array.from({ length: 15 }, (_, i) => (
          <path
            key={i}
            d={`M0 ${106 - i * 2.7} C128 ${128 - i * 7.5} 155 ${-54 + i * 11} 264 ${29 + i * 5} S365 ${128 - i * 9.5} 425 ${42 + i * 2.4}`}
            strokeWidth={i % 5 === 0 ? 1.5 : 0.8}
          />
        ))}
      </svg>
    </header>
  );
}
