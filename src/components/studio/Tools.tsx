"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import MentorPanel from "@/components/mentor/MentorPanel";
import { useDraft, SaveStatus } from "./Draft";
import { Notebook } from "./Notebook";
import { Restore } from "./Restore";
import { api, reason, useAcademy } from "./Studio";
import { Heading } from "./Learning";

type Card = {
  id: string;
  front: string;
  back: string;
  dueAt: string;
  streak: number;
};
export function Notes() {
  return (
    <div className="stack">
      <Notebook />
    </div>
  );
}

export function Review() {
  const selectedId = useSearchParams().get("card");
  const [openedCard, showCard] = useState<string | null>(null);
  const draft = useDraft("review.new", { front: "", back: "" }, (v) => {
    const card = v as Partial<Card> | null;
    return (
      typeof card?.front === "string" &&
      card.front.length <= 1000 &&
      typeof card.back === "string" &&
      card.back.length <= 5000
    );
  });
  const { front, back } = draft.value;
  const [cards, list] = useState<Card[]>([]),
    [notice, info] = useState(""),
    [busy, wait] = useState(false);
  const [show, reveal] = useState(false),
    [now, tick] = useState(0);
  useEffect(() => {
    api<{ cards: Card[] }>("flashcards")
      .then((r) => {
        list(r.cards);
        tick(Date.now());
      })
      .catch((e) => info(reason(e)));
    const h = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(h);
  }, []);
  async function update(
    data:
      | { front: string; back: string }
      | { action: "review"; id: string; rating: string },
  ) {
    wait(true);
    try {
      const { card } = await api<{ card: Card }>("flashcards", data);
      list((old) =>
        [...old.filter((c) => c.id !== card.id), card].sort((a, b) =>
          a.dueAt.localeCompare(b.dueAt),
        ),
      );
      if ("front" in data) {
        draft.change({ front: "", back: "" }, true);
        info("Карточка добавлена");
      } else
        info(
          "Следующее повторение: " +
            new Date(card.dueAt).toLocaleString("ru-RU"),
        );
      reveal(false);
      if ("front" in data) tick(Date.parse(card.dueAt));
    } catch (e) {
      info(reason(e));
    } finally {
      wait(false);
    }
  }
  const due = cards.filter((c) => new Date(c.dueAt).getTime() <= now),
    card = due[0];
  const selected = selectedId
    ? cards.find((item) => item.id === selectedId)
    : undefined;
  return (
    <div className="stack">
      <Heading title="Карточки">
        Попробуй ответить вслух до того, как откроешь обратную сторону.
      </Heading>
      {selectedId && (
        <section className="panel stack" aria-labelledby="selected-card">
          <h2 id="selected-card">Карточка из поиска</h2>
          {selected ? (
            <>
              <h3 className="preserve">{selected.front}</h3>
              <p>Просмотр не меняет срок повторения.</p>
              <button
                type="button"
                className="btn"
                aria-expanded={openedCard === selected.id}
                aria-controls="selected-card-answer"
                onClick={() =>
                  showCard(openedCard === selected.id ? null : selected.id)
                }
              >
                {openedCard === selected.id
                  ? "Скрыть ответ карточки"
                  : "Открыть ответ карточки"}
              </button>
              <p
                id="selected-card-answer"
                className="preserve"
                hidden={openedCard !== selected.id}
              >
                {selected.back}
              </p>
            </>
          ) : (
            <p>{now ? "Карточка не найдена." : "Загружаем карточку…"}</p>
          )}
          <Link className="textlink" href="/review">
            К очереди повторения
          </Link>
        </section>
      )}
      <div className="duo">
        <section className="panel stack">
          <div className="kicker">
            К повторению: {due.length} из {cards.length}
          </div>
          {card ? (
            <>
              <h2>{card.front}</h2>
              {show ? (
                <>
                  <p className="preserve">{card.back}</p>
                  <div className="row">
                    {Object.entries({
                      again: "Ещё раз",
                      hard: "Трудно",
                      good: "Помню",
                    }).map(([rating, label]) => (
                      <button
                        key={rating}
                        className="btn"
                        disabled={busy}
                        onClick={() =>
                          update({ action: "review", id: card.id, rating })
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <button className="btn" onClick={() => reveal(true)}>
                  Показать ответ
                </button>
              )}
            </>
          ) : (
            <p>
              {cards.length
                ? "Ближайшее повторение: " +
                  new Date(cards[0].dueAt).toLocaleString("ru-RU")
                : "Создай свою первую карточку справа или ниже."}
            </p>
          )}
          <p role="status">{notice}</p>
        </section>
        <section className="panel stack">
          <h2>Новая карточка</h2>
          <SaveStatus drafts={[draft]} />
          <fieldset className="stack" disabled={busy || !draft.ready}>
            <label>
              Вопрос
              <textarea
                className="field"
                rows={3}
                value={front}
                maxLength={1000}
                onChange={(e) => draft.change({ front: e.target.value, back })}
              />
            </label>
            <label>
              Ответ
              <textarea
                className="field"
                rows={5}
                value={back}
                maxLength={5000}
                onChange={(e) => draft.change({ front, back: e.target.value })}
              />
            </label>
            <button
              className="btn primary"
              disabled={!front.trim() || !back.trim()}
              onClick={() => update({ front, back })}
            >
              Добавить карточку
            </button>
          </fieldset>
        </section>
      </div>
    </div>
  );
}

export function Settings() {
  const { settings, setPrefs } = useAcademy();
  const choices = [
    {
      key: "theme",
      title: "Тема",
      values: { dark: "Тёмная", light: "Светлая", system: "Системная" },
    },
    {
      key: "accent",
      title: "Акцент",
      values: { violet: "Сирень", cyan: "Лёд", amber: "Янтарь" },
    },
    {
      key: "scale",
      title: "Размер текста",
      values: { normal: "Обычный", large: "Крупный", small: "Мелкий" },
    },
    {
      key: "graphics",
      title: "Трёхмерная сцена на главной",
      values: {
        auto: "Авто",
        low: "Экономно",
        high: "Детально",
        static: "Без 3D",
      },
    },
    {
      key: "density",
      title: "Плотность",
      values: { normal: "Свободная", compact: "Компактная" },
    },
  ];
  return (
    <div className="stack">
      <Heading title="Настройки">
        Изменения хранятся на этом компьютере.
      </Heading>
      <div className="duo">
        <section className="panel stack">
          <h2>Интерфейс</h2>
          {choices.map(({ key, title, values }) => (
            <fieldset className="row" key={key}>
              <legend>{title}</legend>
              {Object.entries(values).map(([v, label]) => (
                <button
                  key={v}
                  className="btn"
                  onClick={() => setPrefs({ [key]: v })}
                  aria-pressed={(settings[key] ?? Object.keys(values)[0]) === v}
                >
                  {label}
                </button>
              ))}
            </fieldset>
          ))}
          <label className="checkline">
            <input
              type="checkbox"
              checked={!!settings.still}
              onChange={(e) => setPrefs({ still: e.target.checked })}
            />
            Уменьшить движение интерфейса
          </label>
        </section>
        <div className="stack">
          <section className="panel stack">
            <h2>Учебная среда</h2>
            <fieldset className="row">
              <legend>Шрифт редактора Monaco</legend>
              {[14, 16, 18].map((size) => (
                <button
                  key={size}
                  type="button"
                  className="btn"
                  aria-pressed={(settings.editorFont ?? 16) === size}
                  onClick={() => setPrefs({ editorFont: size })}
                >
                  {size} px
                </button>
              ))}
            </fieldset>
            <fieldset className="row">
              <legend>Тема редактора</legend>
              {Object.entries({
                "vs-dark": "Тёмная",
                vs: "Светлая",
                "hc-black": "Контрастная",
              }).map(([v, title]) => (
                <button
                  key={v}
                  type="button"
                  className="btn"
                  aria-pressed={(settings.editorTheme ?? "vs-dark") === v}
                  onClick={() => setPrefs({ editorTheme: v })}
                >
                  {title}
                </button>
              ))}
            </fieldset>
            <label className="checkline">
              <input
                type="checkbox"
                checked={settings.focus === true}
                onChange={(e) => setPrefs({ focus: e.target.checked })}
              />
              Режим фокуса в уроках и песочнице
            </label>
            <p>Клавиша Esc возвращает навигацию. Ctrl + K открывает поиск.</p>
          </section>
          <Restore />
        </div>
      </div>
    </div>
  );
}

export function Mentor() {
  return <MentorPanel />;
}
