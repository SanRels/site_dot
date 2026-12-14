import Link from "next/link";
export default function NotFound() {
  return (
    <>
      <h1>Страница не найдена</h1>
      <Link className="btn" href="/learn">
        Перейти к направлениям
      </Link>
    </>
  );
}
