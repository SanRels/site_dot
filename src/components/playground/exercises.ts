import {
  layouts,
  layoutIds,
  isLayout,
  evaluateLayout,
} from "./layout-practice";
import { forms, formIds, isForm, evaluateForm } from "./forms";
import { makePreview, previewToken, type Files } from "./preview";
import { markup, checkMarkupTask } from "./markup";
export const exerciseIds = [
  "semantic-card",
  "responsive-grid",
  ...(Object.keys(markup) as (keyof typeof markup)[]),
  ...layoutIds,
  ...formIds,
] as const;
export type ExerciseId = (typeof exerciseIds)[number];
export const exercises: Record<
  ExerciseId,
  {
    lesson: string;
    title: string;
    objectives: string[];
    hints: string[];
    files: Files;
  }
> = {
  ...markup,
  ...layouts,
  ...forms,
  "semantic-card": {
    lesson: "web-document",
    title: "Семантическая карточка проекта",
    objectives: [
      "Помести содержимое в main, а карточку — в article.",
      "Добавь в карточку заголовок h1, описание и настоящую кнопку с доступной подписью.",
    ],
    hints: [
      "Семантические элементы дают структуру даже без CSS.",
      "Кнопка <button> уже поддерживает клавиатуру. Видимая надпись обычно становится её именем.",
    ],
    files: {
      "index.html":
        '<div class="card">\n  <div>Лаборатория телеметрии</div>\n  <div>Сервис группирует измерения по датчикам.</div>\n  <div>Подробнее</div>\n</div>',
      "style.css":
        "body { font: 1rem system-ui; background: #e7eefb; color: #17213d; padding: 2rem; }\n.card { padding: 1.5rem; border-radius: 1rem; background: #fff; max-width: 24rem; }",
      "script.js": "",
    },
  },
  "responsive-grid": {
    lesson: "web-layout",
    title: "Адаптивная сетка карточек",
    objectives: [
      "Сделай .grid настоящей CSS Grid-сеткой.",
      "При ширине 360 px покажи три карточки по одной в строке, при 900 px — три в одной строке.",
    ],
    hints: [
      "Начни с .grid { display: grid; gap: 1rem; }.",
      "Задай одну колонку по умолчанию и меняй grid-template-columns в @media (min-width: 700px).",
    ],
    files: {
      "index.html":
        '<main>\n  <h1>Проекты команды</h1>\n  <section class="grid" aria-label="Проекты">\n    <article>Телеметрия</article>\n    <article>Карта сети</article>\n    <article>Мониторинг</article>\n  </section>\n</main>',
      "style.css":
        "* { box-sizing: border-box; }\nbody { font: 1rem system-ui; margin: 0; padding: 1rem; background: #e7eefb; color: #17213d; }\narticle { padding: 1rem; border-radius: .6rem; background: #fff; }\n/* Настрой .grid здесь. */",
      "script.js": "",
    },
  },
};
export function getExercise(id: string | null): ExerciseId | null {
  return exerciseIds.find((key) => key === id) ?? null;
}
export async function evaluateExercise(
  id: ExerciseId,
  files: Files,
): Promise<string[]> {
  if (isLayout(id)) return evaluateLayout(id, files);
  if (isForm(id)) return evaluateForm(id, files["index.html"]);
  if (id === "semantic-card") {
    const t = document.createElement("template");
    t.innerHTML = files["index.html"];
    const article = t.content.querySelector("main article");
    const issues: string[] = [];
    if (!article)
      issues.push("Карточка <article> должна находиться внутри <main>.");
    if (!article?.querySelector("h1")?.textContent?.trim())
      issues.push("В карточке нужен непустой заголовок <h1>.");
    if (!article?.querySelector("p")?.textContent?.trim())
      issues.push("В карточке нужен абзац с описанием.");
    if (
      ![...(article?.querySelectorAll("button") ?? [])].some((b) =>
        Boolean((b.getAttribute("aria-label") || b.textContent)?.trim()),
      )
    )
      issues.push("Добавь кнопку с видимой надписью или aria-label.");
    return issues;
  }
  if (id !== "responsive-grid") return checkMarkupTask(id, files["index.html"]);
  async function measure(width: number): Promise<{
    grid: boolean;
    visible: number;
    rows: number;
    width: number;
  } | null> {
    const iframe = document.createElement("iframe");
    const token = previewToken();
    iframe.setAttribute("sandbox", "allow-scripts");
    iframe.setAttribute("aria-hidden", "true");
    iframe.referrerPolicy = "no-referrer";
    iframe.tabIndex = -1;
    iframe.style.cssText = `position:fixed;left:-12000px;top:0;width:${width}px;height:220px;border:0;pointer-events:none`;
    return new Promise((resolve) => {
      function done(value: Awaited<ReturnType<typeof measure>>) {
        clearTimeout(timer);
        window.removeEventListener("message", receive);
        iframe.remove();
        resolve(value);
      }
      function receive(e: MessageEvent) {
        if (
          e.origin !== "null" ||
          e.source !== iframe.contentWindow ||
          typeof e.data !== "object" ||
          !e.data ||
          e.data.token !== token
        )
          return;
        const { grid, visible, rows, width: measuredWidth } = e.data;
        if (
          typeof grid === "boolean" &&
          Number.isSafeInteger(visible) &&
          Number.isSafeInteger(rows) &&
          Number.isSafeInteger(measuredWidth)
        )
          done({ grid, visible, rows, width: measuredWidth });
      }
      const timer = setTimeout(() => done(null), 2500);
      window.addEventListener("message", receive);
      iframe.srcdoc = makePreview(files, token, false, true);
      document.body.append(iframe);
    });
  }
  const results = await Promise.all([measure(360), measure(900)]);
  const issues: string[] = [];
  for (const [index, result] of results.entries()) {
    const width = index === 0 ? 360 : 900,
      rows = index === 0 ? 3 : 1;
    if (!result || result.width !== width) {
      issues.push(`Не удалось измерить макет на ширине ${width} px.`);
      continue;
    }
    if (!result.grid || result.visible !== 3 || result.rows !== rows)
      issues.push(
        `На ширине ${width} px нужны три видимые карточки в ${rows === 1 ? "одной строке" : "трёх строках"} CSS Grid.`,
      );
  }
  return issues;
}
