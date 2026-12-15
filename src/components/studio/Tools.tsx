"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import MentorPanel from "@/components/mentor/MentorPanel";
import {
  courseTracks,
  isCourseTrack,
  type CourseTrack,
} from "@/content/track-scope";
import { useDraft, SaveStatus } from "./Draft";
import { Notebook } from "./Notebook";
import { Restore } from "./Restore";
import { api, reason, useAcademy } from "./Studio";
import css from "./Desk.module.css";
import {
  CalendarClock,
  Plus,
  FileCode2,
  MonitorCog,
  Palette,
  Layers3,
  RotateCcw,
  ArrowRight,
  BadgeCheck,
} from "lucide-react";
import { Heading } from "./Learning";

type Card = {
  id: string;
  front: string;
  back: string;
  dueAt: string;
  streak: number;
  trackId?: CourseTrack | null;
};
const scopeTitles: Record<CourseTrack | "personal", string> = {
  cpp: "C++",
  frontend: "Фронтенд",
  devops: "DevOps",
  personal: "Личные без направления",
};
export function Notes() {
  return (
    <div className={"stack " + css.space + " " + css.notes}>
      <Notebook />
    </div>
  );
}

export function Review() {
  const params = useSearchParams();
  const raw = params.get("track");
  const scope = isCourseTrack(raw) ? raw : "personal";
  return (
    <ReviewDeck key={scope} scope={scope} selectedId={params.get("card")} />
  );
}
function ReviewDeck({
  scope,
  selectedId,
}: {
  scope: CourseTrack | "personal";
  selectedId: string | null;
}) {
  const [openedCard, showCard] = useState<string | null>(null);
  const draft = useDraft(
    scope === "personal" ? "review.new" : "review.new." + scope,
    { front: "", back: "" },
    (v) => {
      const card = v as Partial<Card> | null;
      return (
        typeof card?.front === "string" &&
        card.front.length <= 1000 &&
        typeof card.back === "string" &&
        card.back.length <= 5000
      );
    },
  );
  const { front, back } = draft.value;
  const [cards, list] = useState<Card[]>([]),
    [notice, info] = useState(""),
    [busy, wait] = useState(false);
  const [show, reveal] = useState(false),
    [now, tick] = useState(0);
  useEffect(() => {
    api<{ cards: Card[] }>("flashcards?track=" + scope)
      .then((r) => {
        list(r.cards);
        tick(Date.now());
      })
      .catch((e) => info(reason(e)));
    const h = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(h);
  }, [scope]);
  async function update(
    data:
      | { front: string; back: string }
      | { action: "review"; id: string; rating: string },
  ) {
    wait(true);
    try {
      const { card } = await api<{ card: Card }>("flashcards", {
        ...data,
        track: scope,
      });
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
    <div className={"stack " + css.space + " " + css.review}>
      <Heading title="Карточки">
        Попробуй ответить вслух до того, как откроешь обратную сторону.
      </Heading>
      <nav className="row" aria-label="Колоды направления">
        {[...courseTracks, "personal" as const].map((id) => (
          <Link
            className={id === scope ? "btn primary" : "btn"}
            key={id}
            aria-current={id === scope ? "page" : undefined}
            href={"/review?track=" + id}
          >
            {scopeTitles[id]}
          </Link>
        ))}
      </nav>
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
          <Link className="textlink" href={"/review?track=" + scope}>
            К очереди повторения
          </Link>
        </section>
      )}
      <div className="duo">
        <div className="stack">
          <section className={"panel stack " + css.deck}>
            <div className="kicker row">
              <Layers3 aria-hidden size={19} /> К повторению:{" "}
              {now ? due.length : "…"} из {now ? cards.length : "…"}
            </div>
            {card ? (
              <>
                <h2 className={css.question}>{card.front}</h2>
                {show ? (
                  <>
                    <p
                      className="preserve"
                      role="region"
                      aria-label="Ответ на карточку"
                    >
                      {card.back}
                    </p>
                    <div className="row">
                      {Object.entries({
                        again: "Ещё раз",
                        hard: "Трудно",
                        good: "Помню",
                      }).map(([rating, label]) => (
                        <button
                          key={rating}
                          className={rating === "good" ? "btn primary" : "btn"}
                          disabled={busy}
                          onClick={() =>
                            update({ action: "review", id: card.id, rating })
                          }
                        >
                          {rating === "again" ? (
                            <RotateCcw aria-hidden size={16} />
                          ) : rating === "good" ? (
                            <BadgeCheck aria-hidden size={17} />
                          ) : null}
                          {label}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <button className="btn primary" onClick={() => reveal(true)}>
                    Показать ответ <ArrowRight aria-hidden size={17} />
                  </button>
                )}
              </>
            ) : !now ? (
              <p>Загружаем карточки…</p>
            ) : cards.length ? (
              <>
                <h2>Сейчас нет карточек к повторению</h2>
                <p>
                  Ближайшее повторение:{" "}
                  {new Date(cards[0].dueAt).toLocaleString("ru-RU")}
                </p>
                <Link
                  className="textlink"
                  href={scope === "personal" ? "/course" : "/course/" + scope}
                >
                  К программе обучения <ArrowRight aria-hidden size={16} />
                </Link>
              </>
            ) : (
              <>
                <h2>С чего начать?</h2>
                <p>
                  Создай свою первую карточку. Оставь на лицевой стороне один
                  вопрос, а на обороте запиши короткий ответ своими словами.
                </p>
                <a className="btn primary" href="#new-card-question">
                  Придумать вопрос <ArrowRight aria-hidden size={17} />
                </a>
              </>
            )}
            <p role="status">{notice}</p>
          </section>
          <section className={css.schedule}>
            <h3 className="row">
              <CalendarClock aria-hidden size={20} />
              Как устроено повторение
            </h3>
            <ol>
              <li>Вспомни ответ без подсказки.</li>
              <li>Сравни его с оборотом карточки.</li>
              <li>Укажи сложность. Она влияет на дату следующего показа.</li>
            </ol>
          </section>
        </div>
        <section className="panel stack">
          <h2 className="row">
            <Plus size={22} aria-hidden />
            Новая карточка
          </h2>
          <SaveStatus drafts={[draft]} />
          <fieldset className="stack" disabled={busy || !draft.ready}>
            <label>
              Вопрос
              <textarea
                className="field"
                id="new-card-question"
                rows={3}
                placeholder="Один вопрос по выбранному направлению"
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
                placeholder="Короткое объяснение или пример кода"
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
    <div className={"stack " + css.space + " " + css.settings}>
      <Heading title="Настройки">
        Изменения хранятся на этом компьютере.
      </Heading>
      <div className={css.prefs}>
        <section className="panel stack">
          <h2 className="row">
            <Palette aria-hidden size={24} />
            Интерфейс
          </h2>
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
                  {key === "accent" && (
                    <span aria-hidden className={css.swatch} data-color={v} />
                  )}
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
        <section className="panel stack">
          <h2 className="row">
            <MonitorCog aria-hidden size={24} />
            Учебная среда
          </h2>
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
          <figure
            className={css.sample}
            data-color={String(settings.editorTheme || "vs-dark")}
          >
            <figcaption className="row">
              <FileCode2 size={16} aria-hidden />
              Пример текста редактора
            </figcaption>
            <pre
              style={{
                fontSize:
                  settings.editorFont === 14
                    ? 14
                    : settings.editorFont === 18
                      ? 18
                      : 16,
              }}
            >
              <code>
                <b>const</b> tasks = [<i>&quot;HTML&quot;</i>,{" "}
                <i>&quot;CSS&quot;</i>];{"\n"}console.log(tasks.length);
              </code>
            </pre>
          </figure>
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
  );
}

export function Mentor() {
  return <MentorPanel />;
}
