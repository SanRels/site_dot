import { expect, test } from "@playwright/test";

test("Проверка прогресса объявляет результат и название урока", async ({
  page,
}) => {
  await page.goto("/learn/cpp/cpp-build");
  await page.getByRole("radio", { name: /&&/ }).check();
  await page.getByRole("button", { name: "Проверить ответ" }).click();
  await expect(page.getByRole("status")).toContainText("Верно!");
  await page.goto("/progress");
  const history = page.getByRole("group", {
    name: "Последние 20 ответов, новые справа",
  });
  await expect(
    history
      .getByRole("img", { name: "Верно: Исходник, сборка и запуск" })
      .last(),
  ).toBeVisible();
});

test("Настройки и заметки читаются при увеличении текста и на светлой теме", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/settings");
  const studio = page.locator(".studio");
  const themes = page.getByRole("group", { name: "Тема", exact: true });
  const light = themes.getByRole("button", { name: "Светлая" });
  await light.click();
  await expect(light).toHaveAttribute("aria-pressed", "true");
  await expect(studio).toHaveAttribute("data-theme", "light");
  const large = page
    .getByRole("group", { name: "Размер текста" })
    .getByRole("button", { name: "Крупный" });
  await large.click();
  await expect(large).toHaveAttribute("aria-pressed", "true");
  const mark = await light.evaluate((el) => {
    const before = getComputedStyle(el, "::before");
    return [before.borderRightWidth, before.borderRightColor];
  });
  expect(mark[0]).toBe("2px");
  expect(mark[1]).not.toBe("rgba(0, 0, 0, 0)");

  await page.goto("/notes");
  const title = page.getByLabel("Заголовок", { exact: true });
  await title.focus();
  await expect(title).toBeFocused();
  await expect(title).toHaveCSS("outline-width", "3px");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(391);

  await page.goto("/settings");
  await page
    .getByRole("group", { name: "Тема", exact: true })
    .getByRole("button", { name: "Тёмная" })
    .click();
  await expect(studio).toHaveAttribute("data-theme", "dark");
  const normal = page
    .getByRole("group", { name: "Размер текста" })
    .getByRole("button", { name: "Обычный" });
  await normal.click();
  await expect(normal).toHaveAttribute("aria-pressed", "true");
});
