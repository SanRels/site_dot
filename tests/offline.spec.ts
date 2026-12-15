import { expect, test } from "@playwright/test";

test("Основное обучение не обращается к внешним интернет-ресурсам", async ({
  page,
  baseURL,
}) => {
  if (!baseURL)
    throw new Error("Для проверки необходим адрес локального сервера.");
  const loopback = new URL(baseURL).origin;
  const external: string[] = [];
  await page.context().route(/^https?:\/\//, async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === loopback) return route.continue();
    external.push(url.origin);
    await route.abort("internetdisconnected");
  });

  await page.goto("/?home=1");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goto("/learn/cpp/cpp-build");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Исходник, сборка и запуск",
  );
  await page.getByRole("radio", { name: /&&/ }).check();
  await page.getByRole("button", { name: "Проверить ответ" }).click();
  await expect(page.getByRole("status")).toContainText("Верно!");

  await page.goto("/sandbox?track=frontend");
  await expect(page.locator("main .monaco-editor").first()).toBeVisible();
  await expect(
    page.frameLocator("iframe[sandbox]").getByRole("heading", { level: 1 }),
  ).toHaveText("Привет, Dev Academy!");

  await page.goto("/notes");
  await page.getByLabel("Заголовок", { exact: true }).fill("Локальная заметка");
  await page
    .getByLabel("Текст заметки", { exact: true })
    .fill("Сохранено локально.");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Сохранено");
  await page.reload();
  await expect(
    page.getByText("Локальная заметка", { exact: true }).first(),
  ).toBeVisible();
  expect(external).toEqual([]);
});
