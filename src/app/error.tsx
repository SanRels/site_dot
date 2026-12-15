"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div role="alert">
      <h1>Не удалось открыть страницу</h1>
      <button className="btn" onClick={() => reset()}>
        Попробовать ещё раз
      </button>
    </div>
  );
}
