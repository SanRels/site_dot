import Link from "next/link";
import { Compass, Search, BookOpen } from "lucide-react";
export default function NotFound() {
  return (
    <section
      className="panel stack"
      style={{ maxWidth: "56rem", margin: "8vh auto" }}
    >
      <div className="kicker row">
        <Compass size={24} aria-hidden /> Ошибка 404
      </div>
      <h1>Страница не найдена</h1>
      <p>Проверь адрес или найди нужную тему в программе обучения.</p>
      <div className="row">
        <Link className="btn primary" href="/manuals">
          <BookOpen size={18} aria-hidden />
          Перейти к направлениям
        </Link>
        <Link className="btn" href="/search">
          <Search size={18} aria-hidden />
          Поиск по академии
        </Link>
      </div>
    </section>
  );
}
