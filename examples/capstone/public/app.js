"use strict";
const button = document.querySelector("#refresh");
const statusLine = document.querySelector("#status");
const results = document.querySelector("#results");
const chart = document.querySelector("#chart");
const body = document.querySelector("tbody");
const percent = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });

function valid(row) {
  return (
    row &&
    typeof row.device === "string" &&
    /^[A-Za-z]{1,48}$/.test(row.device) &&
    Number.isInteger(row.count) &&
    row.count > 0 &&
    row.count <= 10000 &&
    Number.isInteger(row.alerts) &&
    row.alerts >= 0 &&
    row.alerts <= row.count &&
    Number.isInteger(row.min) &&
    Number.isInteger(row.max) &&
    Number.isFinite(row.mean) &&
    row.min >= 0 &&
    row.min <= row.mean &&
    row.mean <= row.max &&
    row.max <= 100
  );
}

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function draw(row) {
  const label = element("div", "");
  label.className = "legend";
  label.append(
    element("strong", row.device),
    element("span", percent.format(row.mean) + " %"),
  );
  const bar = document.createElement("progress");
  bar.max = 100;
  bar.value = row.mean;
  bar.setAttribute("aria-label", "Средняя влажность: " + row.device);
  chart.append(label, bar);
  const tr = document.createElement("tr");
  const name = element("th", row.device);
  name.scope = "row";
  tr.append(name);
  for (const value of [
    row.count,
    row.min,
    row.max,
    percent.format(row.mean),
    row.alerts,
  ])
    tr.append(element("td", value));
  body.append(tr);
}

async function refresh() {
  button.disabled = true;
  results.hidden = true;
  statusLine.textContent = "Запрашиваем измерения…";
  chart.replaceChildren();
  body.replaceChildren();
  try {
    const response = await fetch("/api/v1/summary", {
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw Error();
    const rows = await response.json();
    if (!Array.isArray(rows) || rows.length > 10000 || !rows.every(valid))
      throw Error();
    if (!rows.length) {
      statusLine.textContent =
        "Измерений пока нет. Импортируйте файл CSV и обновите сводку.";
      return;
    }
    rows.forEach(draw);
    results.hidden = false;
    statusLine.textContent =
      "Узлов: " +
      rows.length +
      " · Замеров: " +
      rows.reduce((sum, item) => sum + item.count, 0) +
      " · Получено в " +
      new Date().toLocaleTimeString("ru-RU");
  } catch {
    statusLine.textContent =
      "Сводка недоступна. Проверьте сервис и базу, затем нажмите «Обновить».";
  } finally {
    button.disabled = false;
  }
}
button.addEventListener("click", refresh);
refresh();
