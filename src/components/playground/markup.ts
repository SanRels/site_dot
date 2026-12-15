import type { Files } from "./preview";

const sample = (html: string, js = ""): Files => ({
  "index.html": html,
  "style.css": `body { margin: 0 auto; padding: 1.5rem; max-width: 38rem; font: 1rem/1.6 system-ui; color: #17213d; background: #e7eefb; }
input, button, select { font: inherit; margin: .4rem; padding: .3rem .6rem; }
th, td { padding: .6rem; border: 1px solid #7d89a8; }
table { border-collapse: collapse; }`,
  "script.js": js,
});

export const markup = {
  "search-form": {
    lesson: "web-events",
    title: "Отправка поиска клавишей Enter",
    objectives: [
      "Сохрани form#search и добавь обязательное поле input#q с именем q. Свяжи с ним непустой label через for.",
      "Сделай кнопку отправки формы и область p#status с ролью status. Проверь форму клавишей Enter в доверенном примере.",
    ],
    hints: [
      "Текст рядом с полем не создаёт подпись. Значение for должно совпасть с id.",
      "Проверь, что у кнопки нет type=button: нужна отправка формы. Статус должен существовать до ввода.",
    ],
    files: sample(
      `<form id="search">
  Найти <input id="q">
  <button type="button">Искать</button>
</form>
<p id="status"></p>`,
      `document.querySelector("#search").addEventListener("submit", event => {
  event.preventDefault();
  const text = event.target.elements.q.value.trim();
  document.querySelector("#status").textContent = text ? "Запрос: " + text : "Нужен запрос";
});`,
    ),
  },
  "radio-filter": {
    lesson: "web-events",
    title: "Фильтр по статусу заказа",
    objectives: [
      "Внутри формы сгруппируй две радиокнопки в fieldset с непустым legend. Используй имя state и значения open, closed.",
      "Помести каждую радиокнопку внутрь собственного label с текстом. Пусть при открытии выбран только open.",
    ],
    hints: [
      "Checkbox допускает несколько ответов. Радиокнопки с одним name образуют группу.",
      "В группе нужен ровно один атрибут checked. Значение checked=false тоже означает выбор!",
    ],
    files: sample(`<form>
  <input type="checkbox"> Открытые
  <input type="checkbox"> Закрытые
</form>`),
  },
  "skip-doc": {
    lesson: "web-a11y-behavior",
    title: "Быстрый переход к инструкции",
    objectives: [
      "Добавь до nav ссылку «К содержанию» на #manual. Замени div#manual на main и добавь ему tabindex=-1.",
      "Проверь порядок с Tab и Enter. Заголовок h1 сохрани внутри единственного main.",
    ],
    hints: [
      "Якорь — ссылка с href, начинающимся с #. В id решётка не нужна.",
      "Отрицательный tabindex позволяет принять фокус при переходе и не создаёт лишней остановки Tab.",
    ],
    files:
      sample(`<nav><a href="#start">Начало</a> · <a href="#faq">Вопросы</a></nav>
<div id="manual"><h1>Быстрый запуск</h1>
<section id="start">Выбери урок.</section>
<section id="faq">Где мой прогресс?</section></div>`),
  },
  "status-table": {
    lesson: "web-document",
    title: "Таблица времени отклика",
    objectives: [
      "Создай таблицу с непустым caption. В thead укажи два заголовка столбцов через th scope=col.",
      "Добавь две строки в tbody: API и 21, затем Web и 35. В каждой строке подписывай узел через th scope=row, а число помести в td.",
    ],
    hints: [
      "Подпись caption объясняет единицу измерения; каждая строка задаётся tr.",
      "В шапке оба заголовка относятся к столбцам. В теле каждой строки слева нужен заголовок строки.",
    ],
    files: sample(`<p>Отклик, мс</p>
<div>Узел | Задержка</div>
<div>API | 21</div>
<div>Web | 35</div>`),
  },
  "details-help": {
    lesson: "web-a11y-behavior",
    title: "Справка без JavaScript",
    objectives: [
      "Замени два блока двумя элементами details с разными непустыми summary в начале и ответами в p.",
      "Оставь первый открытым по умолчанию, второй — закрытым. Проверь раскрытие с клавиатуры.",
    ],
    hints: [
      "У details уже есть управление мышью и клавиатурой.",
      "Открытие задаёт наличие атрибута open, а не его текстовое значение.",
    ],
    files: sample(`<div>Как начать? <p>Открой урок.</p></div>
<div>Как сохранить? <p>Дождись статуса сохранения.</p></div>`),
  },
  "event-target": {
    lesson: "web-propagation",
    title: "Кнопки для делегирования событий",
    objectives: [
      "В ul#tasks оставь две задачи li с разными непустыми data-id. В каждой замени span на кнопку type=button с data-action=done.",
      "Внутри каждой кнопки помести strong с текстом. Запусти проверенный код и нажми прямо на strong: ближайшая кнопка найдёт нужную задачу.",
    ],
    hints: [
      "В обработчике closest ищет совпадение среди предков нажатого элемента.",
      "Помещай data-id на li, а data-action на кнопку: это два разных уровня.",
    ],
    files: sample(
      `<ul id="tasks">
  <li>Код <span>Готово</span></li>
  <li>Тест <span>Готово</span></li>
</ul>`,
      `document.querySelector("#tasks").addEventListener("click", event => {
  const button = event.target.closest("button[data-action='done']");
  if (!button) return;
  const task = button.closest("li");
  task.style.textDecoration = "line-through";
  console.info("Задача выполнена:", task.dataset.id);
});`,
    ),
  },
};

const text = (el: Element | null | undefined) => el?.textContent?.trim() ?? "";
export function checkMarkupTask(id: keyof typeof markup, html: string) {
  const t = document.createElement("template");
  t.innerHTML = html;
  const root = t.content;
  const errors: string[] = [];
  switch (id) {
    case "search-form": {
      const f = root.querySelector("form#search");
      if (
        !f?.querySelector("input#q[name=q][required]:not([disabled])") ||
        !text(f.querySelector("label[for=q]"))
      )
        errors.push(
          "Проверь обязательное поле, его имя и подпись внутри form#search.",
        );
      if (
        !text(
          f?.querySelector(
            "button:not([type]):not([disabled]), button[type=submit]:not([disabled])",
          ),
        )
      )
        errors.push("Добавь внутри формы доступную кнопку отправки с текстом.");
      if (!root.querySelector("p#status[role=status]"))
        errors.push("Не найдена область объявления результата.");
      break;
    }
    case "radio-filter": {
      const group = root.querySelector("form fieldset");
      if (!text(group?.querySelector(":scope > legend")))
        errors.push("Назови группу с помощью legend внутри fieldset.");
      const radios = [
        ...(group?.querySelectorAll<HTMLInputElement>(
          "input[type=radio][name=state]:not([disabled])",
        ) ?? []),
      ];
      if (
        radios.length !== 2 ||
        !["open", "closed"].every((value) =>
          radios.some(
            (r) =>
              r.value === value &&
              text(r.closest("label")) &&
              r.defaultChecked === (value === "open"),
          ),
        ) ||
        radios[0].closest("label") === radios[1].closest("label")
      )
        errors.push(
          "Сверь значения, отдельные подписи и исходный выбор двух радиокнопок state.",
        );
      break;
    }
    case "skip-doc": {
      const a = root.querySelector("a[href='#manual']"),
        nav = root.querySelector("nav");
      if (
        !a ||
        text(a) !== "К содержанию" ||
        !nav ||
        !(a.compareDocumentPosition(nav) & Node.DOCUMENT_POSITION_FOLLOWING)
      )
        errors.push(
          "Ссылка «К содержанию» должна вести к #manual и предшествовать nav.",
        );
      if (
        root.querySelectorAll("main").length !== 1 ||
        root.querySelectorAll("#manual").length !== 1 ||
        !text(root.querySelector("main#manual[tabindex='-1'] h1"))
      )
        errors.push("Проверь id, tabindex и заголовок основного раздела.");
      break;
    }
    case "status-table": {
      const table = root.querySelector("table");
      const headers = [
        ...(table?.querySelectorAll("thead tr > th[scope=col]") ?? []),
      ];
      if (
        !text(table?.querySelector("caption")) ||
        headers.length !== 2 ||
        headers.some((h) => !text(h))
      )
        errors.push("Нужны подпись таблицы и два заголовка столбцов.");
      const rows = [...(table?.querySelectorAll("tbody > tr") ?? [])];
      if (
        rows.length !== 2 ||
        rows.some(
          (r, i) =>
            text(r.querySelector("th[scope=row]")) !== ["API", "Web"][i] ||
            text(r.querySelector("td")) !== ["21", "35"][i],
        )
      )
        errors.push(
          "Проверь строки API и Web, числовые значения и заголовки строк.",
        );
      break;
    }
    case "details-help": {
      const details = [...root.querySelectorAll("details")];
      if (
        details.length !== 2 ||
        details.some(
          (d) =>
            !d.firstElementChild?.matches("summary") ||
            !text(d.firstElementChild) ||
            !text(d.querySelector("p")),
        ) ||
        text(details[0].firstElementChild) ===
          text(details[1].firstElementChild)
      )
        errors.push(
          "Нужны два разных заголовка summary и два непустых ответа.",
        );
      if (!details[0]?.open || details[1]?.open)
        errors.push("Изначально открыт только первый ответ.");
      break;
    }
    case "event-target": {
      const tasks = [...root.querySelectorAll("ul#tasks > li")];
      const ids = tasks.map((t) => t.getAttribute("data-id")?.trim());
      if (tasks.length !== 2 || ids.some((v) => !v) || new Set(ids).size !== 2)
        errors.push("Нужны две задачи с разными идентификаторами.");
      if (
        tasks.some(
          (t) =>
            !text(
              t.querySelector(
                "button[type=button][data-action=done]:not([disabled]) strong",
              ),
            ),
        )
      )
        errors.push(
          "В каждой задаче нужна кнопка действия с выделенным текстом.",
        );
      break;
    }
  }
  return errors;
}
