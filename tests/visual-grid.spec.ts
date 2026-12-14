import { expect, test } from "@playwright/test";

test("CSS Grid: минимальная колонка шире контейнера и точно совпадает с ним", async ({
  page,
}) => {
  await Promise.all([
    page.waitForResponse(
      (r) =>
        new URL(r.url()).pathname === "/api/state" &&
        r.request().method() === "GET" &&
        r.ok(),
    ),
    page.goto("/learn/frontend"),
  ]);
  const model = page.getByRole("region", { name: "Учебный эксперимент" });
  const width = model.getByRole("slider").nth(0),
    minimum = model.getByRole("slider").nth(1);
  await width.press("Home");
  await minimum.press("End");
  const grid = model.getByRole("list", { name: "Сетка карточек" });
  await expect(grid).toHaveCSS("width", "220px");
  await expect(grid.getByRole("listitem").first()).toHaveCSS("width", "240px");
  await expect(model.getByRole("status")).toContainText("выступает на 20 px");
  await width.press("ArrowRight");
  await width.press("ArrowRight");
  await expect(grid).toHaveCSS("width", "240px");
  await expect(model.getByRole("status")).toContainText("Колонок: 1.");
  expect(
    await grid.evaluate((node) => node.scrollWidth - node.clientWidth),
  ).toBe(0);
});
