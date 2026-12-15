import { expect, test, type Page } from "@playwright/test";

async function open(page: Page, route: string, title: string) {
  const response = page.waitForResponse(
    (r) => new URL(r.url()).pathname === "/api/state" && r.status() === 200,
  );
  await page.goto("/manuals/frontend/" + route);
  await response;
  const pane = page
    .locator("main details")
    .filter({ has: page.locator("summary").filter({ hasText: title }) });
  await pane.locator(":scope > summary").click();
  await expect(pane).toHaveAttribute("open", "");
  return pane;
}

test("Flexbox действительно переносит третью плитку по двум осям", async ({
  page,
}) => {
  for (const route of ["it/it-06", "frontend/frontend-04"]) {
    const pane = await open(page, route, "Как работает перенос во Flexbox");
    const layout = pane.getByRole("group", {
      name: "Реальная раскладка Flexbox",
    });
    const measure = () =>
      layout.locator("span").evaluateAll((nodes) =>
        nodes.map((el) => {
          const r = el.getBoundingClientRect();
          return [Math.round(r.left), Math.round(r.top)];
        }),
      );
    const before = await measure();
    expect(before[2][1]).toBe(before[0][1]);
    await pane.getByRole("button", { name: "Укоротить ось" }).click();
    const row = await measure();
    expect(row[2][1]).toBeGreaterThan(row[0][1]);
    await pane.getByRole("button", { name: "В столбец" }).click();
    const col = await measure();
    expect(col[2][0]).toBeGreaterThan(col[0][0]);
    await pane.getByRole("button", { name: "Прижать к концу" }).click();
    expect((await measure())[0][1]).toBeGreaterThan(col[0][1]);
  }
});
test("Символ родителя меняет селектор и цвет рамки", async ({ page }) => {
  const pane = await open(
    page,
    "it/it-self-03",
    "Проверь селектор до сборки SCSS",
  );
  const ticket = pane.getByText("Заявка закрыта", { exact: false });
  await expect(ticket).toHaveCSS("border-top-color", "rgb(112, 128, 144)");
  await pane.getByRole("button", { name: "Без символа &" }).click();
  await expect(ticket).toHaveCSS("border-top-color", "rgb(0, 128, 128)");
  await expect(pane.getByRole("status")).toContainText("Совпадения нет");
  await pane.getByText("Как впервые собрать файл на Linux").click();
  await expect(pane.locator("pre")).toContainText(
    "sass ticket.scss ticket.css",
  );
});
test("Обработчик на двух из шести страниц, без утечки состояния", async ({
  page,
}) => {
  const pane = await open(
    page,
    "frontend/frontend-08",
    "Один скрипт на шести страницах",
  );
  for (const name of [
    "about",
    "friends",
    "group",
    "sps",
    "hobbies",
    "index",
    "about",
  ]) {
    await pane
      .getByRole("button", { name: name + ".html", exact: true })
      .click();
    const button = pane.getByRole("button", { name: "Развернуть раздел" });
    if (["about", "group"].includes(name)) {
      await expect(button).toHaveAttribute("aria-expanded", "false");
      await button.click();
      await expect(pane.getByRole("status")).toContainText("hidden = false");
      if (name === "group")
        await pane.getByRole("button", { name: "Свернуть раздел" }).click();
    } else {
      await expect(button).toHaveCount(0);
      await expect(pane.getByRole("status")).toContainText("Узлов нет");
    }
  }
});
