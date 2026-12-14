"use client";
import { useState } from "react";
import { api, reason, useAcademy } from "./Studio";
const titles = {
  notes: "Заметки",
  cards: "Карточки",
  settings: "Настройки",
  attempts: "Попытки в архиве",
};
type Preview = {
  summary: Record<keyof typeof titles, { add: number; skip: number }>;
  token: string;
};
export function Restore() {
  const { reload } = useAcademy();
  const [preview, set] = useState<(Preview & { backup: string }) | null>(null),
    [busy, wait] = useState(false),
    [notice, info] = useState("");
  async function snapshot() {
    wait(true);
    info("");
    try {
      const result = await api<{ name: string; bytes: number }>(
        "snapshots",
        {},
      );
      info(
        "Сохранена полная копия: " +
          result.name +
          " (" +
          Math.ceil(result.bytes / 1024) +
          " КиБ).",
      );
    } catch (e) {
      info(reason(e));
    } finally {
      wait(false);
    }
  }
  async function inspect(file: File) {
    set(null);
    wait(true);
    info("");
    try {
      if (file.size > 1048576) throw Error("Размер файла превышает 1 МиБ.");
      const backup = await file.text();
      const result = await api<Preview>("backup", {
        action: "preview",
        backup,
      });
      set({ ...result, backup });
    } catch (e) {
      info(reason(e));
    } finally {
      wait(false);
    }
  }
  async function apply() {
    if (!preview) return;
    wait(true);
    try {
      const result = await api<Pick<Preview, "summary">>("backup", {
        action: "apply",
        backup: preview.backup,
        token: preview.token,
      });
      set(null);
      info(
        "Добавлено записей: " +
          Object.values(result.summary).reduce((n, x) => n + x.add, 0) +
          ".",
      );
      await reload();
    } catch (e) {
      info(reason(e));
    } finally {
      wait(false);
    }
  }
  return (
    <section className="panel stack">
      <h2>Личные данные</h2>
      <p>
        JSON переносит заметки, карточки, настройки и архив попыток, но не
        черновики кода, историю наставника и зачёты лабораторных. Импорт
        ограничен 1 МиБ, 5 000 заметок, 5 000 карточек, 300 настроек и 10 000
        попыток. Если выгрузка превысит хотя бы один лимит, загрузить её обратно
        не получится.
      </p>
      <p>
        Полная копия SQLite включает сохранённые черновики, результаты и
        настройки. Дождись окончания автосохранения. Инструкция по
        восстановлению есть в README.
      </p>
      <button className="btn" type="button" disabled={busy} onClick={snapshot}>
        Создать полную копию SQLite
      </button>
      <a href="/api/backup" className="btn" download>
        Экспортировать JSON
      </a>
      <h3>Импорт из JSON</h3>
      <p>
        Выбери файл. Сначала покажем, какие записи добавятся. Существующие
        данные не заменяются. Импортированные попытки архивируются и не дают
        зачёта.
      </p>
      <input
        disabled={busy}
        type="file"
        aria-label="Выбрать резервную копию JSON"
        accept=".json,application/json"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void inspect(file);
          e.target.value = "";
        }}
      />
      {preview && (
        <>
          <table className="restoreTable">
            <caption>Предпросмотр восстановления</caption>
            <thead>
              <tr>
                <th>Раздел</th>
                <th>Добавим</th>
                <th>Пропустим</th>
              </tr>
            </thead>
            <tbody>
              {(Object.keys(titles) as (keyof typeof titles)[]).map((k) => (
                <tr key={k}>
                  <th scope="row">{titles[k]}</th>
                  <td>{preview.summary[k].add}</td>
                  <td>{preview.summary[k].skip}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="row">
            <button className="btn primary" onClick={apply} disabled={busy}>
              Подтвердить восстановление
            </button>
            <button className="btn" onClick={() => set(null)} disabled={busy}>
              Отмена
            </button>
          </div>
        </>
      )}
      <p role="status">{busy ? "Проверяем данные…" : notice}</p>
    </section>
  );
}
