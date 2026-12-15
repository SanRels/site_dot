import { test, expect } from "@playwright/test";
import { listState, reduce, microtask } from "../src/content/browser-path";
test("Интерактивные модели: повтор значения, очередь и биты", async ({
  page,
}) => {
  const model = page.getByRole("region", { name: "Интерактивная модель" });
  await page.goto("/learn/cpp/cpp-lower-bound");
  const advance = model.getByRole("button", { name: "Сузить диапазон" });
  for (let i = 0; i < 2; ++i) await advance.click();
  await expect(model).toContainText("Первый подходящий индекс: 2.");
  await model.getByRole("slider").press("End");
  for (let i = 0; i < 2; ++i) await advance.click();
  await expect(model).toContainText("подходящих чисел нет");
  await page.goto("/learn/frontend/web-task-queue");
  for (let i = 0; i < 6; ++i)
    await model.getByRole("button", { name: "Следующий шаг" }).click();
  await expect(model).toContainText("Журнал: АБВГ");
  await page.goto("/learn/devops/ops-permissions");
  await model
    .getByRole("group", { name: /Группа/ })
    .getByRole("button", { name: /Запись/ })
    .click();
  await expect(model).toContainText("760 · rwxrw----");
});
test("Сводка и независимые черновики сквозного проекта после перезагрузки", async ({
  page,
}) => {
  await page.goto("/projects#capstone-telemetry");
  const workshop = page.locator("#capstone-telemetry");
  async function open() {
    await workshop
      .getByRole("button", { name: "План и стартовые файлы" })
      .click();
    await workshop.getByRole("button", { name: "summary.json" }).click();
  }
  await open();
  await workshop
    .getByText("Запустить эталон для сверки", { exact: true })
    .click();
  await expect(
    workshop.getByText("node examples/capstone/main.mjs demo", { exact: true }),
  ).toBeVisible();
  const file = workshop.getByLabel("Файл проекта: summary.json");
  await file.fill("[]");
  const check = workshop.getByRole("button", { name: "Сверить сводку" });
  await check.click();
  await expect(workshop).toContainText("два разных устройства");
  const valid = JSON.stringify([
    { device: "south", count: 2, min: 0, max: 100, mean: 50, alerts: 1 },
    { device: "north", count: 2, min: 80, max: 81, mean: 80.5, alerts: 1 },
  ]);
  await file.fill(valid);
  await check.click();
  await expect(workshop).toContainText("Поля сводки совпали");
  await expect
    .poll(
      async () =>
        (
          await (
            await page.request.get(
              "/api/studio-state?key=workfile.capstone-telemetry.summary.json",
            )
          ).json()
        ).value,
    )
    .toBe(valid);
  await workshop.getByRole("button", { name: "readings.csv" }).click();
  await expect(workshop.getByLabel("Файл проекта: readings.csv")).toHaveValue(
    /^1,north,80/,
  );
  await page.reload();
  await open();
  await expect(file).toHaveValue(valid);
});
// Dedicated empty context, no student data or learner snippets; only fixed
// first-party lesson examples executed separately from the Academy UI.
test("Эталоны учебных документов: список, сумма и микрозадачи", async ({
  browser,
}) => {
  const page = await browser.newPage({ offline: true });
  try {
    await page.setContent(listState.example!.code);
    await expect(page.getByRole("listitem")).toHaveCount(3);
    await page.getByRole("searchbox").fill(" ЛАМ ");
    await expect(page.getByRole("listitem")).toHaveText(["Лампа"]);
    await page.goto("about:blank");
    await page.setContent(reduce.example!.code);
    await expect(page.locator("output")).toContainText("40,10");
    await page.goto("about:blank");
    await page.setContent(microtask.example!.code);
    await page.getByRole("button").click();
    await expect(page.locator("pre")).toHaveText("АБВГ");
  } finally {
    await page.close();
  }
});
