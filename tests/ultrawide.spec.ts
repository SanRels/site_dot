import { expect, test } from "@playwright/test";

test("На 3440×1440 условие больше не выталкивает редактор вниз", async ({
  page,
}) => {
  await page.setViewportSize({ width: 3440, height: 1440 });
  await page.goto("/sandbox?exercise=grid-rail");
  const editor = page.locator("main .monaco-editor").first();
  const preview = page.locator('iframe[title="Предпросмотр сайта"]').first();
  await expect(editor).toBeVisible();
  await expect(preview).toBeVisible();
  const view = await page.evaluate(() => ({
    width: innerWidth,
    scroll: document.documentElement.scrollWidth,
    main: document.querySelector("main")?.getBoundingClientRect().width ?? 0,
  }));
  expect(view.scroll).toBeLessThanOrEqual(3441);
  expect(view.main / view.width).toBeGreaterThanOrEqual(0.85);
  expect((await editor.boundingBox())!.y).toBeLessThan(480);
  expect((await preview.boundingBox())!.width).toBeGreaterThanOrEqual(900);
  await expect(
    page.getByRole("button", { name: "Проверить упражнение" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Следующая подсказка" }).click();
  await expect(page.getByRole("list", { name: "Подсказки" })).toBeVisible();
  await expect(editor).toBeVisible();
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(
    page.getByRole("button", { name: "Проверить упражнение" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(769);
});

test("Широкий урок держит маршрут рядом с кодом, обычный не дублирует меню", async ({
  page,
}) => {
  await page.setViewportSize({ width: 3440, height: 1440 });
  await page.goto("/learn/frontend/web-abort");
  await page.getByRole("button", { name: "Код", exact: true }).click();
  const editor = page.locator("main .monaco-editor").first();
  await expect(editor).toBeVisible();
  expect((await editor.boundingBox())!.height).toBeGreaterThan(580);
  const route = page.getByRole("navigation", { name: "Маршрут курса" });
  await expect(route).toBeVisible();
  const active = route.locator('[aria-current="page"]');
  await expect(active).toBeInViewport();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(3441);
  await page.getByRole("link", { name: "К заданию" }).click();
  await expect(page).toHaveURL(/#task$/);
  await expect(
    page.getByRole("heading", { name: "Самостоятельная работа" }),
  ).toBeInViewport();
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expect(route).not.toBeVisible();
  await page.getByRole("button", { name: "Маршрут", exact: true }).click();
  await expect(
    page
      .getByRole("complementary", { name: "Рабочая панель" })
      .getByRole("heading", { name: "Маршрут" }),
  ).toBeVisible();
});
