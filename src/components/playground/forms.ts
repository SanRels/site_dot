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
  return { title, lesson, files, objectives, hints };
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
};
export type FormId = keyof typeof forms;
export const formIds = Object.keys(forms) as FormId[];
export function isForm(id: string): id is FormId {
  return Object.hasOwn(forms, id);
}
const title = (field: HTMLInputElement | HTMLSelectElement) =>
  Array.from(field.labels ?? []).some((l) => !!l.textContent?.trim());
function matches(form: HTMLFormElement, expected: [string, string][]) {
  const actual = Array.from(new FormData(form).entries());
  return (
    actual.length === expected.length &&
    expected.every(
      ([key, value], i) => key === actual[i][0] && value === actual[i][1],
    )
  );
}

// Parse only into a detached inert fragment; never mount learner markup or
// submit a form. Native constraints and successful values are the test oracle.
export function evaluateForm(id: FormId, html: string): string[] {
  const template = document.createElement("template");
  template.innerHTML = html;
  const all = template.content.querySelectorAll("form");
  if (all.length !== 1 || all[0].noValidate)
    return ["Нужна одна форма с включённой браузерной проверкой."];
  const form = all[0];
  const inputs = Array.from(form.querySelectorAll("input"));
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
