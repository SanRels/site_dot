import { makePreview, previewToken, type Files } from "./preview";
import { readLayout, type Box, type Layout } from "./layout-probe";

type Spec = {
  lesson: string;
  title: string;
  objectives: string[];
  hints: string[];
  files: Files;
  count: number;
  widths: number[];
  inspect: (layout: Layout) => string | null;
};
const cssTask = (
  title: string,
  lesson: string,
  elements: string[],
  rules: string,
  objectives: [string, string],
  hints: [string, string],
  inspect: Spec["inspect"],
  widths = [360, 900],
): Spec => ({
  title,
  lesson,
  count: elements.length,
  widths,
  inspect,
  objectives: [
    ...objectives,
    "Дополняй style.css. Разметку задания оставь без изменений. Проверяем ширины: " +
      widths.join(", ") +
      " px.",
  ],
  hints,
  files: {
    "index.html":
      '<main class="stage">\n  ' + elements.join("\n  ") + "\n</main>",
    "style.css": `body { margin: 0; padding: 16px; font: 16px/1.5 system-ui; color: #18223c; background: #edf2ff; }
.stage { background: white; }
.stage > * { margin: 0; background: #d8e3ff; }
${rules}
/* Продолжи здесь. */`,
    "script.js": "",
  },
});
const near = (a: number, b: number) => Math.abs(a - b) <= 1;
const right = (box: Box) => box.x + box.w;
const bottom = (box: Box) => box.y + box.h;
const middle = (box: Box) => box.y + box.h / 2;
const spaced = (a: Box, b: Box, gap: number) => near(b.x - right(a), gap);
const equalRow = (a: Box, b: Box) => near(a.y, b.y) && near(a.h, b.h);

export const layouts = {
  "frame-ratio": cssTask(
    "Место для видео до загрузки",
    "web-layout",
    ["<figure>Разбор задачи · 04:10</figure>"],
    "figure { display: grid; place-items: center; height: 180px; }",
    [
      "Зарезервируй для видео прямоугольник 16:9, чтобы при загрузке плеера текст ниже не сдвигался. Оставь по 16 px от края окна.",
      "Растяни figure на всю доступную ширину. Например, при ширине окна 672 px нужен кадр 640 × 360 px. Не загружай само видео.",
    ],
    [
      "Заданная в пикселях высота подходит только для одной ширины. Вычисли нужную высоту как ширину, умноженную на 9/16.",
      "Укажи aspect-ratio для figure и оставь высоту автоматической, иначе пропорция не сможет её изменить.",
    ],
    ({ viewport, boxes: [s, f] }) =>
      near(s.x, 16) &&
      near(s.w, viewport - 32) &&
      near(f.x, s.x) &&
      near(f.w, s.w) &&
      near(f.h, (f.w * 9) / 16)
        ? null
        : `Кадр сейчас ${Math.round(f.w)} × ${Math.round(f.h)} px. Ожидаем ширину ${viewport - 32} px и высоту в отношении 9:16 к ней.`,
    [320, 475, 672, 960],
  ),
  "reading-column": cssTask(
    "Строка, за которой легко следить",
    "web-layout",
    [
      "<article>У каждой новой строки есть начало. На широком мониторе глазу трудно его найти, если абзац растянут на весь экран.</article>",
    ],
    ".stage { padding: 20px; }",
    [
      "Ограничь внешнюю ширину .stage до 640 px и размести колонку по центру окна. До этого предела занимай всё место между полями страницы по 16 px.",
      "Внутри .stage оставь по 20 px с каждой стороны текста. Например, уже при ширине окна 672 px текст занимает 600 px и дальше не растёт.",
    ],
    [
      "Проверь, входит ли padding в max-width. Обычная модель содержимого прибавляет ещё 40 px.",
      "Примени border-box к .stage. Когда ширина достигнет ограничения, раздели свободное пространство через автоматические боковые поля.",
    ],
    ({ viewport, boxes: [s, a] }) => {
      const expected = Math.min(viewport - 32, 640);
      if (!near(s.w, expected) || !near(s.x * 2 + s.w, viewport))
        return `Ожидаем колонку шириной ${expected} px с равными полями, а её ширина сейчас ${Math.round(s.w)} px.`;
      return near(a.x - s.x, 20) &&
        near(right(s) - right(a), 20) &&
        near(a.y - s.y, 20) &&
        near(bottom(s) - bottom(a), 20)
        ? null
        : "Проверь все четыре расстояния от края колонки до блока article.";
    },
    [360, 672, 738, 1280],
  ),
  "grid-rail": cssTask(
    "Оглавление рядом с двумя разделами",
    "web-layout",
    [
      "<aside>Оглавление</aside>",
      "<section>Теория</section>",
      "<section>Практика</section>",
    ],
    ".stage { display: grid; gap: 16px; }\nsection { min-height: 80px; }",
    [
      "На ширине окна до 720 px включительно оставь три блока сетки друг под другом на всю ширину. Сохрани интервалы 16 px и высоту разделов не меньше 80 px.",
      "Выше 720 px оглавление занимает слева 180 px и всю высоту двух разделов. Справа теория и практика идут друг под другом на всю оставшуюся ширину. Сохрани поля страницы по 16 px.",
    ],
    [
      "При 721 px на разделы остаётся 721 − 32 − 180 − 16 = 493 px. Не дели место между колонками поровну.",
      "В медиазапросе задай фиксированную и гибкую колонки. Оглавление должно охватывать две строки через grid-row: span 2.",
    ],
    ({ width, viewport, boxes: [s, rail, a, b] }) => {
      if (
        s.display !== "grid" ||
        !near(s.x, 16) ||
        !near(s.w, viewport - 32) ||
        !near(rail.x, s.x) ||
        !near(rail.y, s.y) ||
        !near(bottom(b), bottom(s))
      )
        return "Проверь края сетки и положение оглавления в её левом верхнем углу.";
      if (
        !near(a.x, b.x) ||
        !near(right(a), right(s)) ||
        !near(right(b), right(s)) ||
        !near(b.y - bottom(a), 16) ||
        a.h < 80 ||
        b.h < 80
      )
        return "Разделы должны идти вертикально до правого края сетки, с одинаковой шириной и зазором 16 px.";
      return (
        width <= 720
          ? near(rail.w, s.w) && near(a.w, s.w) && near(a.y - bottom(rail), 16)
          : near(rail.w, 180) &&
            near(rail.h, s.h) &&
            near(a.y, rail.y) &&
            spaced(rail, a, 16)
      )
        ? null
        : "Сверь порог 720 px и проверь, какие строки и колонки занимает оглавление.";
    },
    [375, 720, 721, 1024],
  ),
  "code-scroll": cssTask(
    "Прокрутка только внутри журнала",
    "web-a11y-behavior",
    [
      '<pre tabindex="0" aria-label="Журнал"><code>12:14:05     POST     /api/lessons     201     45 ms     Сохранено</code></pre>',
      "<p>Запрос завершён успешно.</p>",
    ],
    "pre { font: 14px/24px monospace; }\ncode { display: block; width: 640px; }",
    [
      "Строка журнала занимает 640 px. Не сжимай её и не обрезай. Разреши горизонтальную прокрутку только внутри pre и только при нехватке места. Проверь её стрелками после перехода клавишей Tab.",
      "Сохрани поля страницы по 16 px и шрифт журнала 14 px с высотой строки 24 px. Блок pre и пояснение под ним занимают всю доступную ширину. При 672 px строка уже должна помещаться без прокрутки.",
    ],
    [
      "Сравни ширину видимой области pre и вложенного code. На узком экране первая меньше второй.",
      "Выбери для overflow-x у pre режим auto. Скрытие у body не позволит прочитать конец строки.",
    ],
    ({ viewport, boxes: [s, log, caption] }) => {
      const available = viewport - 32;
      if (
        ![s, log, caption].every(
          (b) => near(b.w, available) && near(b.x, 16),
        ) ||
        caption.y < bottom(log)
      )
        return "Не расширяй всю страницу и оставь пояснение под журналом.";
      return log.overflow === "auto" &&
        near(log.inside, available) &&
        near(log.content, Math.max(640, available)) &&
        log.line === 24 &&
        log.font === 14
        ? null
        : `Внутри pre сейчас ${log.inside} px, содержимое занимает ${log.content} px. Проверь overflow-x, ширину code и исходный шрифт.`;
    },
    [360, 540, 672, 1024],
  ),
  "box-budget": cssTask(
    "Ширина без сюрпризов",
    "web-layout",
    ["<p>Статус заказа</p>"],
    ".stage { width: 100%; padding: 16px; border: 4px solid #5272bd; }",
    [
      "Исправь переполнение .stage: сейчас к заданным 100% добавляются отступы и рамка.",
      "Включи их в ширину через box-sizing. Сохрани слева и справа по 16 px до края окна, внутренний отступ 16 px и рамку 4 px.",
    ],
    [
      "Сравни размер содержимого с размером всей рамки. На узком экране внешняя ширина должна быть 328 px.",
      "Измени модель расчёта ширины .stage, а не саму ширину. Нужен режим, где рамка уже входит в 100%.",
    ],
    ({ boxes: [s, c], viewport }) =>
      s.box === "border-box" &&
      near(s.w, viewport - 32) &&
      near(s.x, 16) &&
      s.pad === 16 &&
      s.border === 4 &&
      near(c.x - s.x, 20) &&
      near(right(s) - right(c), 20)
        ? null
        : "Внешняя ширина должна включать рамку и отступы; сейчас " +
          Math.round(s.w) +
          " px вместо " +
          (viewport - 32) +
          " px.",
  ),
  "toolbar-edges": cssTask(
    "Панель действий у краёв",
    "web-cascade-flex",
    ["<strong>Заметки</strong>", "<button>Создать</button>"],
    ".stage { height: 96px; }\nbutton { padding: 12px; }",
    [
      "Собери строку Flexbox высотой 96 px. Прижми надпись слева, кнопку справа без внешних отступов.",
      "Элементы разной высоты должны быть выровнены по центру поперечной оси.",
    ],
    [
      "За горизонталь отвечает главная ось. Меняй распределение свободного пространства на родителе.",
      "Оставь свободное место между элементами через justify-content, затем выбери центр через align-items.",
    ],
    ({ boxes: [s, a, b] }) =>
      s.display === "flex" &&
      near(s.h, 96) &&
      near(a.x, s.x) &&
      near(right(s), right(b)) &&
      near(middle(a), middle(s)) &&
      near(middle(b), middle(s)) &&
      a.h !== b.h &&
      right(a) <= b.x
        ? null
        : "Проверь Flexbox, высоту панели, привязку к краям и центры элементов.",
  ),
  "flex-tags": cssTask(
    "Метки с переносом строки",
    "web-cascade-flex",
    ["API", "Сборка", "Тест", "Релиз"].map((x) => "<span>" + x + "</span>"),
    ".stage > span { width: 140px; text-align: center; }",
    [
      "Собери Flexbox с переносом. Сохрани метки шириной 140 px, промежуток по обеим осям — 12 px.",
      "При 360 px разложи в две строки по две метки; при 900 px все четыре должны войти в одну строку. Порядок сохраняй.",
    ],
    [
      "Без переноса Flexbox может сжимать метки, даже когда задана их ширина.",
      "Задай flex-wrap на контейнере и используй gap вместо внешних полей.",
    ],
    ({ boxes: [s, a, b, c, d], width }) => {
      if (
        s.display !== "flex" ||
        s.wrap !== "wrap" ||
        [a, b, c, d].some((x) => !near(x.w, 140))
      )
        return "Нужен Flexbox с переносом без сжатия меток.";
      if (
        !equalRow(a, b) ||
        !equalRow(c, d) ||
        !spaced(a, b, 12) ||
        !spaced(c, d, 12)
      )
        return "Проверь интервалы в парах меток.";
      return (
        width === 360
          ? near(a.x, c.x) && near(c.y - bottom(a), 12)
          : equalRow(b, c) && spaced(b, c, 12)
      )
        ? null
        : "Проверь переход между второй и третьей метками.";
    },
  ),
  "grid-lead": cssTask(
    "Главная новость на всю сетку",
    "web-layout",
    ["Событие недели", "Обзор", "Интервью"].map(
      (x) => "<article>" + x + "</article>",
    ),
    ".stage { display: grid; gap: 12px; }\narticle { padding: 8px; }",
    [
      "До 600 px включительно расположи три новости вертикально на всю ширину. Выше 600 px под первой новостью нужны две равные колонки.",
      "Оставь CSS Grid и зазоры 12 px. Первая новость всегда занимает всю ширину контейнера.",
    ],
    [
      "Сначала проверь мобильный вариант без колонок. Добавь две равные дорожки только на широком экране.",
      "Для первой новости задай диапазон от первой до последней линии сетки через grid-column.",
    ],
    ({ boxes: [s, a, b, c], width }) => {
      if (
        s.display !== "grid" ||
        !near(a.w, s.w) ||
        !near(a.x, s.x) ||
        !near(b.y - bottom(a), 12)
      )
        return "Первая новость должна занимать всю строку Grid с отступом до следующей строки 12 px.";
      return (
        width <= 600
          ? near(b.w, s.w) && near(c.w, s.w) && near(c.y - bottom(b), 12)
          : equalRow(b, c) &&
            near(b.w, c.w) &&
            spaced(b, c, 12) &&
            near(b.x, s.x) &&
            near(right(c), right(s))
      )
        ? null
        : "Нижние новости не соответствуют текущей ширине окна. Проверь порог и распределение колонок.";
    },
    [360, 600, 601, 900],
  ),
  "reading-type": cssTask(
    "Заголовок с плавным масштабом",
    "web-layout",
    ["<h1>Дневник студента</h1>"],
    "h1 { font-size: 48px; line-height: 1; }",
    [
      "Размер h1 должен равняться 4% ширины окна, но не меньше 18 и не больше 36 px.",
      "Сделай высоту строки равной 1,5 размера шрифта на всех ширинах.",
    ],
    [
      "Единица vw равна одному проценту ширины окна. Проверь сначала середину диапазона.",
      "Функция clamp принимает нижнюю границу, желаемое значение и верхнюю границу. Для line-height удобно число без единицы.",
    ],
    ({ width, boxes: [, h] }) => {
      const expected = Math.min(36, Math.max(18, width * 0.04));
      return Math.abs(h.font - expected) < 0.1 &&
        Math.abs(h.line - expected * 1.5) < 0.15
        ? null
        : "Ожидаем шрифт " +
            expected.toFixed(1) +
            " px и высоту строки " +
            (expected * 1.5).toFixed(1) +
            " px, получено " +
            h.font.toFixed(1) +
            " и " +
            h.line.toFixed(1) +
            " px.";
    },
    [360, 620, 800, 1080],
  ),
  "long-identifier": cssTask(
    "Длинный идентификатор в журнале",
    "web-layout",
    [
      "<code>session_8da741405b94138c95ca03979cb2b2179ec844b505778a81cf9e</code>",
    ],
    "code { display: block; font: 16px/24px monospace; }",
    [
      "Разреши перенос длинной последовательности без пробелов. При 360 px нужно несколько строк, при 900 px — одна.",
      "Сохрани 16 px и высоту строки 24 px. Не обрезай текст и не добавляй горизонтальную прокрутку.",
    ],
    [
      "Внутри одной длинной последовательности браузеру не хватает обычных мест переноса.",
      "Проверь overflow-wrap на code. Учитывай, что скрытие переполнения не меняет длину строки.",
    ],
    ({ width, boxes: [s, c] }) =>
      near(s.w, c.w) &&
      c.content <= c.inside + 1 &&
      c.overflow === "visible" &&
      c.font === 16 &&
      c.line === 24 &&
      (width === 360 ? c.h >= 47 : near(c.h, 24))
        ? null
        : "Сохрани шрифт и видимость всей строки. Сейчас тексту доступно " +
          c.inside +
          " px, требуется " +
          c.content +
          " px.",
  ),
  "cascade-alarm": cssTask(
    "Каскад: только аварийный статус",
    "web-cascade-flex",
    [
      '<p class="state">В работе</p>',
      '<p class="state alarm">Ошибка</p>',
      '<p class="state">Готово</p>',
    ],
    ".stage .state { color: #16456c; }\n.alarm { color: #a02040; }",
    [
      "Исправь каскад: у абзаца .alarm нужен цвет текста #a02040 и жирность от 700.",
      "У соседних абзацев оставь цвет #16456c и обычную жирность 400.",
    ],
    [
      "У правила с двумя классами выше специфичность, чем у одиночного класса ниже по файлу.",
      "Составь более точный селектор: второй абзац имеет оба класса одновременно, между ними не ставят пробел.",
    ],
    ({ boxes: [, a, b, c] }) =>
      a.color === "rgb(22, 69, 108)" &&
      c.color === a.color &&
      b.color === "rgb(160, 32, 64)" &&
      b.weight >= 700 &&
      a.weight === 400 &&
      c.weight === 400
        ? null
        : "Проверь вычисленные цвета и жирность. У аварийного статуса сейчас " +
          b.color +
          ", " +
          b.weight +
          ".",
  ),
  "touch-actions": cssTask(
    "Удобные кнопки на телефоне",
    "web-a11y-behavior",
    ["<button>−</button>", "<button>+</button>", "<button>↺</button>"],
    "button { width: 22px; height: 22px; padding: 0; }",
    [
      "Поставь три кнопки в ряд по порядку. В этом интерфейсе нужна область нажатия не меньше 44 × 44 px для каждой кнопки.",
      "Оставь между соседними границами не меньше 12 px. Кнопки должны начинаться на одной высоте.",
    ],
    [
      "Размер символа — не размер кнопки. Оцени реальную рамку каждого элемента.",
      "Через min-width и min-height можно превысить исходные размеры. Интервал проще задать через gap на flex-контейнере.",
    ],
    ({ boxes: [, a, b, c] }) =>
      [a, b, c].every((x) => x.w >= 44 && x.h >= 44 && near(x.y, a.y)) &&
      b.x - right(a) >= 11.9 &&
      c.x - right(b) >= 11.9
        ? null
        : "Сравни ширину, высоту и расстояния между реальными границами кнопок.",
  ),
  "flex-ratio": cssTask(
    "Рабочая зона и навигация",
    "web-cascade-flex",
    ["<aside>Меню</aside>", "<article>Редактор</article>"],
    ".stage { display: flex; gap: 16px; }",
    [
      "Сохрани Flexbox и зазор 16 px между меню и редактором. Распредели всё остальное место в отношении 1:3.",
      "Панели начинаются у левого и заканчиваются у правого края .stage. Решение должно работать на обеих ширинах.",
    ],
    [
      "Доли относятся к остатку после вычитания gap, а не ко всей ширине окна.",
      "Задай нулевую базу flex-basis для обеих панелей и разные коэффициенты flex-grow.",
    ],
    ({ boxes: [s, a, b] }) =>
      s.display === "flex" &&
      near(a.x, s.x) &&
      near(right(b), right(s)) &&
      spaced(a, b, 16) &&
      equalRow(a, b) &&
      near(b.w, a.w * 3)
        ? null
        : "Ширины панелей: " +
          Math.round(a.w) +
          " и " +
          Math.round(b.w) +
          " px. Проверь нулевую базу и пропорцию.",
  ),
  "center-dialog": cssTask(
    "Диалог по центру области",
    "web-layout",
    ["<section>Отмена загрузки</section>"],
    ".stage { height: 240px; }\nsection { width: 200px; height: 80px; text-align: center; }",
    [
      "Используй CSS Grid у .stage, чтобы расположить панель 200 × 80 px по центру области высотой 240 px.",
      "Совмести геометрические центры по обеим осям. Текст внутри панели уже выровнен отдельно.",
    ],
    [
      "text-align управляет текстом, а не положением самой панели.",
      "Для одного дочернего элемента Grid проверь сокращённое свойство place-items.",
    ],
    ({ boxes: [s, d] }) =>
      s.display === "grid" &&
      near(s.h, 240) &&
      near(d.w, 200) &&
      near(d.h, 80) &&
      near(middle(s), middle(d)) &&
      near(s.x + s.w / 2, d.x + d.w / 2)
        ? null
        : "Проверь размеры и положение центра панели внутри сетки.",
  ),
};
export type LayoutId = keyof typeof layouts;
export const layoutIds = Object.keys(layouts) as LayoutId[];
export function isLayout(id: string): id is LayoutId {
  return Object.hasOwn(layouts, id);
}

function measure(
  spec: Spec,
  css: string,
  width: number,
): Promise<Layout | null> {
  const frame = document.createElement("iframe");
  const token = previewToken();
  frame.setAttribute("sandbox", "allow-scripts");
  frame.setAttribute("aria-hidden", "true");
  frame.referrerPolicy = "no-referrer";
  frame.tabIndex = -1;
  frame.style.cssText =
    "position:fixed;left:-12000px;top:0;width:" +
    width +
    "px;height:600px;border:0;pointer-events:none";
  return new Promise((resolve) => {
    function done(result: Layout | null) {
      clearTimeout(timer);
      window.removeEventListener("message", receive);
      frame.remove();
      resolve(result);
    }
    function receive(e: MessageEvent) {
      if (
        e.origin !== "null" ||
        !frame.contentWindow ||
        e.source !== frame.contentWindow
      )
        return;
      const metrics = readLayout(e.data, token, width, spec.count);
      if (metrics) done(metrics);
    }
    const timer = setTimeout(() => done(null), 3000);
    window.addEventListener("message", receive);
    try {
      frame.srcdoc = makePreview(
        { ...spec.files, "style.css": css },
        token,
        false,
        "layout",
      );
      document.body.append(frame);
    } catch {
      done(null);
    }
  });
}

export async function evaluateLayout(
  id: LayoutId,
  files: Files,
): Promise<string[]> {
  const spec = layouts[id];
  if (files["index.html"] !== spec.files["index.html"])
    return [
      "Верни исходную разметку index.html: это задание проверяет только style.css.",
    ];
  const issues: string[] = [];
  for (const width of spec.widths) {
    const result = await measure(spec, files["style.css"], width);
    if (!result)
      return [
        "Не удалось измерить макет на ширине " +
          width +
          " px. Повтори проверку.",
      ];
    const issue =
      result.page > result.viewport + 1 ||
      result.boxes.some(
        (b) =>
          !b.visible ||
          b.w < 1 ||
          b.h < 1 ||
          b.x < -1 ||
          right(b) > result.viewport + 1 ||
          b.y < -1 ||
          bottom(b) > 601,
      )
        ? "Элементы должны быть видимы и помещаться в окно без горизонтальной прокрутки."
        : spec.inspect(result);
    if (issue) issues.push(width + " px: " + issue);
  }
  return issues;
}
