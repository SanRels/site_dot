import type { Files } from "./preview";

function task(
  title: string,
  lesson: string,
  html: string,
  objectives: [string, string],
  hints: [string, string],
) {
  const files: Files = {
    "index.html": html,
    "style.css": `body { margin: 0 auto; max-width: 34rem; padding: 1.25rem; font: 16px/1.5 system-ui; color: #19264a; background: #f1f4ff; }
form { display: grid; gap: 12px; padding: 18px; background: white; }
label { display: block; }
input, button, select { max-width: 100%; padding: .6rem; font: inherit; }
input:invalid, select:invalid { outline: 2px solid #a02040; }`,
    "script.js": "",
  };
  return {
    title,
    lesson,
    files,
    objectives: [
      ...objectives,
      "Внутри form используй только label, input, select и option. Напиши текст подписи прямо в label. Сохрани заданные id и имена полей, не добавляй обёртки или кнопки.",
    ],
    hints,
  };
}
export const forms = {
  "seats-range": task(
    "Места на интенсиве",
    "web-form-number",
    `<form>
  <label for="seats">Число мест</label>
  <input id="seats">
</form>`,
    [
      "Настрой обязательное числовое поле #seats с именем seats. Можно выбрать целое число мест от 1 до 8.",
      "Сохрани текстовую подпись. Проверь, что дробное значение и пустое поле не принимаются браузером.",
    ],
    [
      "Текстовая клавиатура не создаёт числовых ограничений. Начни с типа поля.",
      "Задай обе границы, обязательность и шаг. Граница 8 должна быть допустимой.",
    ],
  ),
  "time-slot": task(
    "Запись с шагом в полчаса",
    "web-events",
    `<form>
  <label for="slot">Начало консультации</label>
  <input id="slot" type="time" name="slot">
</form>`,
    [
      "Ограничь время консультаций с 09:00 до 17:30 включительно. Доступны только интервалы по 30 минут.",
      "Оставь имя и подпись. Запрети пустое время. Проверь, что 09:15 отклоняется, а 12:30 принимается.",
    ],
    [
      "У time обе границы записываются как часы и минуты, а не число минут с полуночи.",
      "Шаг измеряется в секундах. Переведи в них половину часа.",
    ],
  ),
  "multiple-tags": task(
    "Повторяющиеся параметры фильтра",
    "web-query-contract",
    `<form>
  <label><input type="checkbox" name="web"> Фронтенд</label>
  <label><input type="checkbox" name="ops"> DevOps</label>
  <label><input type="checkbox" name="cpp"> C++</label>
</form>`,
    [
      "Передай три независимых флажка под общим именем tag. Значения в порядке документа: web, ops, cpp.",
      "Изначально выбраны Фронтенд и C++. Проверь переключение: в FormData нужны только отмеченные значения без склейки в одну строку.",
    ],
    [
      "Каждое отмеченное поле добавляет собственную запись, даже когда имя уже использовано.",
      "Сделай одинаковые name и разные value. Для исходного выбора укажи checked только у двух флажков.",
    ],
  ),
  "immutable-ticket": task(
    "Не потеряй номер заявки",
    "web-query-contract",
    `<form>
  <label>Номер <input name="ticket" value="A-204" disabled></label>
  <label>Ответственный <input name="owner" value="Анна"></label>
  <label>Внутренняя пометка <input name="memo" value="Черновик"></label>
</form>`,
    [
      "Номер ticket должен остаться видимым, неизменяемым в интерфейсе и попасть в FormData со значением A-204. Оставь owner редактируемым.",
      "Отключи поле memo, чтобы оно не отправлялось. Это поведение интерфейса, а не защита от изменения запроса на сервере.",
    ],
    [
      "Отключённое поле обычно не входит в отправляемые данные. Это нужно для пометки, но не для номера.",
      "Сопоставь readonly и disabled. Убедись, что значение номера не потеряно.",
    ],
  ),
  "choose-direction": task(
    "Осознанный выбор направления",
    "web-events",
    `<form>
  <label for="track">Направление</label>
  <select id="track">
    <option>Выбери направление</option>
    <option>Программирование на C++</option>
    <option>Фронтенд</option>
    <option>DevOps</option>
  </select>
</form>`,
    [
      "Сделай выбор #track обязательным и одиночным. Имя поля — track. Изначально видна подсказка без допустимого значения.",
      "Три пункта должны передавать соответственно cpp, frontend, devops. Сохрани подпись и проверь каждый выбор.",
    ],
    [
      "У option без явного value значением становится текст. Он не пуст даже у подсказки.",
      "Первая опция должна иметь пустую строку в value. Добавь required у самого select.",
    ],
  ),
  "contact-list": task(
    "Несколько адресов для уведомлений",
    "web-events",
    `<form>
  <label for="emails">Получатели</label>
  <input name="emails" id="emails" type="text">
</form>`,
    [
      "Используй нативную проверку электронной почты. Поле обязательно и должно принимать один или несколько адресов через запятую.",
      "Сохрани имя и подпись. Адрес без @ и список с ошибкой должны отклоняться. Никаких писем отправлять не нужно.",
    ],
    [
      "Не пиши регулярное выражение: нужная проверка есть в HTML.",
      "Атрибут multiple работает не только с выбором файлов. Проверь его вместе с type=email.",
    ],
  ),
  "opt-in-reset": task(
    "Обязательное подтверждение и добровольная подписка",
    "web-a11y-behavior",
    `<form>
  <label for="rules">Я прочитал правила</label>
  <input id="rules" type="checkbox" name="rules" checked>
  <label for="news">Хочу получать новости</label>
  <input id="news" type="checkbox" name="news" required>
</form>`,
    [
      "Оставь два флажка с раздельными текстовыми подписями. В исходном состоянии оба сняты. Без подтверждения правил форма не должна проходить проверку. Подписка на новости добровольная.",
      "Для подтверждения правил передавай rules=yes, для подписки — news=weekly. Выбери только новости: в FormData попадёт news=weekly, но форма должна остаться невалидной.",
    ],
    [
      "Проверь, какой флажок действительно обязателен. Значение checked=false всё равно означает исходный выбор.",
      "Задай каждому полю собственный value вместо стандартного on. Неотмеченные флажки не входят в FormData, даже если у них есть value.",
    ],
  ),
  "select-languages": task(
    "Языки документации в одном списке",
    "web-query-contract",
    `<form>
  <label for="lang">Языки документации</label>
  <select id="lang" name="lang">
    <option>Русский</option>
    <option>Английский</option>
    <option>Немецкий</option>
  </select>
</form>`,
    [
      "Настрой обязательный список с множественным выбором. Языки должны передаваться как ru, en, de в порядке разметки. В исходном состоянии выбраны только русский и немецкий.",
      "Сними все отметки: браузер должен отклонить пустой выбор. Выбери английский, потом русский: FormData должен содержать две записи lang — сначала ru, затем en.",
    ],
    [
      "В этом списке каждый вариант может быть выбран независимо. Применяй multiple и required к самому select.",
      "Видимое имя и отправляемый код различаются. Укажи value у каждого option и selected у двух вариантов по умолчанию.",
    ],
  ),
};
export type FormId = keyof typeof forms;
export const formIds = Object.keys(forms) as FormId[];
export function isForm(id: string): id is FormId {
  return Object.hasOwn(forms, id);
}
const title = (field: HTMLInputElement | HTMLSelectElement) =>
  Array.from(field.labels ?? []).some((label) =>
    Array.from(label.childNodes).some(
      (node) => node.nodeType === Node.TEXT_NODE && !!node.textContent?.trim(),
    ),
  );
function matches(form: HTMLFormElement, expected: [string, string][]) {
  const actual = Array.from(new FormData(form).entries());
  return (
    actual.length === expected.length &&
    expected.every(
      ([key, value], i) => key === actual[i][0] && value === actual[i][1],
    )
  );
}

// Chromium resolves labels reliably only for connected controls. Rebuild
// the exercise in a separate document with no browsing context. Originals,
// raw HTML, event handlers, URLs and styles never enter the new document.
const names = new Set([
  "seats",
  "slot",
  "tag",
  "ticket",
  "owner",
  "memo",
  "track",
  "emails",
  "web",
  "ops",
  "cpp",
  "rules",
  "news",
  "lang",
]);
const inputTypes = new Set(["text", "number", "time", "email", "checkbox"]);
function isolatedForm(html: string): HTMLFormElement | null {
  const template = document.createElement("template");
  template.innerHTML = html;
  const original = template.content.querySelectorAll("form");
  if (original.length !== 1 || original[0].hasAttribute("novalidate"))
    return null;
  const doc = document.implementation.createHTMLDocument("");
  if (doc.defaultView !== null) return null;
  const form = doc.createElement("form");
  const copy = (from: Element, to: HTMLElement, depth: number): boolean => {
    if (depth > 12) return false;
    for (const node of from.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        to.append(doc.createTextNode(node.textContent ?? ""));
        continue;
      }
      if (node.nodeType === Node.COMMENT_NODE) continue;
      if (
        !(node instanceof Element) ||
        node.namespaceURI !== "http://www.w3.org/1999/xhtml"
      )
        return false;
      const tag = node.localName;
      if (
        tag !== "label" &&
        tag !== "input" &&
        tag !== "select" &&
        tag !== "option"
      )
        return false;
      const child = doc.createElement(tag);
      if (tag === "input") {
        const type = node.getAttribute("type")?.toLowerCase() ?? "text";
        if (!inputTypes.has(type)) return false;
        child.setAttribute("type", type);
        for (const attr of ["min", "max", "step"]) {
          const value = node.getAttribute(attr);
          if (value !== null) {
            if (!/^(?:[0-9.:+-]{1,24}|any)$/.test(value)) return false;
            child.setAttribute(attr, value);
          }
        }
      }
      if (tag === "label") {
        const target = node.getAttribute("for");
        if (target !== null) child.setAttribute("for", target);
      }
      if (tag === "input" || tag === "select") {
        const name = node.getAttribute("name");
        if (name !== null) {
          if (!names.has(name)) return false;
          child.setAttribute("name", name);
        }
        const id = node.getAttribute("id");
        if (id !== null) {
          if (!names.has(id)) return false;
          child.setAttribute("id", id);
        }
      }
      if (tag === "option" || tag === "input") {
        const value = node.getAttribute("value");
        if (value !== null) child.setAttribute("value", value);
      }
      for (const flag of [
        "required",
        "disabled",
        "multiple",
        "readonly",
        "checked",
        "selected",
      ]) {
        if (node.hasAttribute(flag)) child.setAttribute(flag, "");
      }
      if (!copy(node, child, depth + 1)) return false;
      to.append(child);
    }
    return true;
  };
  if (!copy(original[0], form, 0)) return null;
  doc.body.append(form);
  return form;
}

export function evaluateForm(id: FormId, html: string): string[] {
  const form = isolatedForm(html);
  if (!form)
    return [
      "Используй одну форму с включённой проверкой. Внутри оставь только label, input, select и option с указанными в задании именами полей.",
    ];
  const inputs = Array.from(form.querySelectorAll("input"));
  if (id === "opt-in-reset") {
    const [rules, news] = inputs;
    if (
      form.elements.length !== 2 ||
      inputs.length !== 2 ||
      inputs.some(
        (field, i) =>
          field.type !== "checkbox" ||
          !field.willValidate ||
          field.name !== ["rules", "news"][i] ||
          field.id !== field.name ||
          !title(field),
      )
    )
      return [
        "Проверь id, имена и связь обеих подписей с доступными флажками в исходном порядке.",
      ];
    if (
      rules.checked ||
      news.checked ||
      !rules.validity.valueMissing ||
      !news.validity.valid
    )
      return [
        "Начни без отметок. Только флажок правил должен требовать выбора.",
      ];
    news.checked = true;
    if (form.checkValidity() || !matches(form, [["news", "weekly"]]))
      return [
        "Подписка сама по себе не подтверждает правила. Проверь её value.",
      ];
    rules.checked = true;
    if (
      !form.checkValidity() ||
      !matches(form, [
        ["rules", "yes"],
        ["news", "weekly"],
      ])
    )
      return [
        "С обеими отметками ожидаем допустимую форму и два параметра: rules=yes, news=weekly.",
      ];
    news.checked = false;
    if (!form.checkValidity() || !matches(form, [["rules", "yes"]]))
      return ["Прочитав правила, пользователь может продолжить без подписки."];
    // reset() may do nothing in a document without a browsing context.
    // Verify declared defaults and fresh native state, not a reset event.
    const original = isolatedForm(html);
    return inputs.every((field) => !field.defaultChecked) &&
      original &&
      !original.checkValidity() &&
      matches(original, [])
      ? []
      : ["Проверь исходные значения: оба флажка должны быть сняты."];
  }
  if (id === "select-languages") {
    const field = form.querySelector<HTMLSelectElement>("select#lang");
    if (
      form.elements.length !== 1 ||
      !field ||
      field.name !== "lang" ||
      !title(field) ||
      !field.willValidate ||
      !field.required ||
      !field.multiple ||
      field.options.length !== 3
    )
      return [
        "Нужен обязательный список lang с подписью и тремя независимо выбираемыми языками.",
      ];
    const options = Array.from(field.options);
    if (
      options.some(
        (option, index) =>
          option.disabled ||
          !option.textContent?.trim() ||
          option.value !== ["ru", "en", "de"][index],
      )
    )
      return [
        "Сверь три доступных варианта: подписи не пусты, коды — ru, en и de.",
      ];
    const defaults: [string, string][] = [
      ["lang", "ru"],
      ["lang", "de"],
    ];
    if (!field.validity.valid || !matches(form, defaults))
      return ["При открытии должны быть выбраны только русский и немецкий."];
    field.selectedIndex = -1;
    if (!field.validity.valueMissing || !matches(form, []))
      return [
        "При снятии всех отметок ожидаем пустой набор данных и ошибку обязательного поля.",
      ];
    options[1].selected = true;
    options[0].selected = true;
    if (
      !field.validity.valid ||
      !matches(form, [
        ["lang", "ru"],
        ["lang", "en"],
      ])
    )
      return [
        "Проверь повторяющиеся записи lang: ru, затем en, независимо от порядка кликов.",
      ];
    const original = isolatedForm(html);
    return options.every(
      (option, index) => option.defaultSelected === (index !== 1),
    ) &&
      original &&
      original.checkValidity() &&
      matches(original, defaults)
      ? []
      : ["Проверь исходные значения: отметь только русский и немецкий."];
  }
  if (id === "multiple-tags") {
    if (
      inputs.length !== 3 ||
      inputs.some(
        (input, i) =>
          input.type !== "checkbox" ||
          input.name !== "tag" ||
          input.value !== ["web", "ops", "cpp"][i] ||
          !title(input),
      )
    )
      return ["Проверь подписи, общее имя и три разных значения флажков."];
    if (
      !matches(form, [
        ["tag", "web"],
        ["tag", "cpp"],
      ])
    )
      return ["В начальном состоянии нужны ровно два значения tag: web и cpp."];
    inputs.forEach((input, i) => (input.checked = i === 1));
    if (!matches(form, [["tag", "ops"]]))
      return [
        "При выборе только DevOps должен остаться один параметр tag со значением ops.",
      ];
    return [];
  }
  if (id === "immutable-ticket") {
    const byName = (name: string) =>
      inputs.find(
        (field) => field.name === name && field.type === "text" && title(field),
      );
    const ticket = byName("ticket"),
      owner = byName("owner"),
      memo = byName("memo");
    if (!ticket?.readOnly || !owner || owner.readOnly || !memo?.disabled)
      return [
        "Проверь подписи трёх текстовых полей, доступность редактирования и состояние memo.",
      ];
    owner.value = "Ирина";
    return matches(form, [
      ["ticket", "A-204"],
      ["owner", "Ирина"],
    ])
      ? []
      : [
          "В FormData ожидаются номер A-204 и изменённый ответственный, без пометки.",
        ];
  }
  if (id === "choose-direction") {
    const field = form.querySelector<HTMLSelectElement>("select#track");
    if (
      !field ||
      !title(field) ||
      field.name !== "track" ||
      !field.required ||
      !field.willValidate ||
      field.multiple ||
      field.options.length !== 4 ||
      field.selectedIndex !== 0 ||
      !field.validity.valueMissing
    )
      return [
        "Нужен обязательный список с подписью, подсказкой без значения и тремя вариантами.",
      ];
    for (const [i, value] of ["cpp", "frontend", "devops"].entries()) {
      field.selectedIndex = i + 1;
      if (
        !field.options[i + 1].textContent?.trim() ||
        !field.validity.valid ||
        !matches(form, [["track", value]])
      )
        return [
          "Проверь вариант №" + (i + 1) + ": ожидаем значение " + value + ".",
        ];
    }
    return [];
  }
  const specs = {
    "seats-range": {
      name: "seats",
      type: "number",
      ok: ["1", "2", "8"],
      bad: ["0", "1.5", "9"],
    },
    "time-slot": {
      name: "slot",
      type: "time",
      ok: ["09:00", "09:30", "12:30", "17:30"],
      bad: ["08:30", "09:15", "18:00"],
    },
    "contact-list": {
      name: "emails",
      type: "email",
      ok: ["a@example.org", "a@example.org,b@example.org"],
      bad: ["адрес", "a@example.org,ошибка"],
    },
  };
  const spec = specs[id];
  const field = inputs.find((f) => f.id === spec.name);
  if (
    !field ||
    field.type !== spec.type ||
    field.name !== spec.name ||
    !title(field) ||
    !field.willValidate ||
    !field.required
  )
    return ["Проверь тип, id, имя, обязательность и подпись поля."];
  for (const example of ["", ...spec.bad, ...spec.ok]) {
    field.value = example;
    const needed = spec.ok.includes(example);
    if (field.validity.valid !== needed)
      return [
        "Проверка значения «" +
          (example || "пусто") +
          "»: браузер должен его " +
          (needed ? "принять." : "отклонить."),
      ];
    if (needed && !matches(form, [[spec.name, example]]))
      return ["Сверь имя поля и переданное значение для " + example + "."];
  }
  return [];
}
