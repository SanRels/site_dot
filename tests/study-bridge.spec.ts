import { expect, test, type Page } from "@playwright/test";

async function open(page: Page, no: number) {
  await page.goto("/manuals/cpp/algorithms/cpp-" + no);
  await expect(page.getByLabel("Черновик решения")).toBeEnabled();
  const heading = page
    .locator("main summary")
    .filter({ hasText: "Интерактивная модель · C++" });
  await heading.focus();
  await heading.press("Enter");
  const model = heading.locator("..");
  await expect(model).toContainText("не запуск программы");
  return model;
}

test("C++: прогноз по аргументу, частичная очистка и переключение сценария", async ({
  page,
}) => {
  const argumentsModel = await open(page, 11);
  await argumentsModel.getByRole("button", { name: "7", exact: true }).click();
  await expect(argumentsModel).toContainText("Верно.");
  await argumentsModel
    .getByRole("button", { name: "Ссылка", exact: true })
    .click();
  await expect(argumentsModel).toContainText("x = ?");
  await argumentsModel.getByRole("button", { name: "8", exact: true }).click();
  await expect(argumentsModel).toContainText("Верно.");
  const matrix = await open(page, 12);
  for (const step of [
    "delete[] rows[1];",
    "delete[] rows[0];",
    "delete[] rows;",
  ]) {
    await matrix.getByRole("button", { name: step, exact: true }).click();
  }
  await expect(matrix).toContainText("Все выделенные блоки освобождены");
  await matrix.getByRole("button", { name: "0", exact: true }).click();
  await expect(
    matrix.getByRole("button", { name: "delete[] rows;", exact: true }),
  ).toBeEnabled();
  await expect(matrix.getByText("не создана", { exact: true })).toHaveCount(3);
  await page.setViewportSize({ width: 390, height: 844 });
  await matrix
    .locator("summary")
    .filter({ hasText: "Пример для песочницы" })
    .click();
  await expect(matrix.locator("pre code")).toContainText("limit = 0;");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(391);
});

test("C++: отказ не меняет поле, очистка буферов и повторный разбор", async ({
  page,
}) => {
  const field = await open(page, 13);
  await field.getByRole("button", { name: "100", exact: true }).click();
  await field.getByRole("button", { name: "110", exact: true }).click();
  await expect(field).toContainText("Сохранилось предыдущее значение: 100");
  const trace = await open(page, 14);
  for (let i = 0; i < 8; i++)
    await trace.getByRole("button", { name: "Дальше", exact: true }).click();
  await expect(trace).toContainText("C → D → B → A");
  await trace.getByRole("button", { name: "Сначала", exact: true }).click();
  await expect(
    trace.getByRole("button", { name: "Назад", exact: true }),
  ).toBeDisabled();
  await expect(trace).toContainText("A → 4");
});
