import { test, expect, type Page } from "@playwright/test";
import { courseBlocks } from "../src/content/course";
import type { CourseVisual } from "../src/content/course/types";

async function open(page: Page, id: Extract<CourseVisual, `web-${string}`>) {
  const visual = courseBlocks("frontend").find(
    ({ block }) => block.visual === id,
  );
  if (!visual) throw Error(`Урок без привязки к интерактивной модели ${id}`);
  const ready = page.waitForResponse(
    (resp) => new URL(resp.url()).pathname === "/api/state" && resp.ok(),
  );
  await page.goto(visual.href);
  await ready;
  return page.locator("#theory").getByRole("region", {
    name: {
      "web-box": "Что входит в ширину блока?",
      "web-flex": "Где закончится ряд Flexbox?",
      "web-grid": "Сколько колонок поместится в Grid?",
    }[id],
    exact: true,
  });
}
test("Блочная модель: внешний отступ не входит в ширину, рамка меняет поле текста", async ({
  page,
}) => {
  const lab = await open(page, "web-box");
  const width = async (part: string) =>
    lab.getByTestId(part).evaluate((el) => el.getBoundingClientRect().width);
  await expect(lab.getByTestId("box-content")).toHaveText("200 px");
  expect(await width("box-border")).toBe(228);
  expect(await width("box-content")).toBe(200);
  await lab.getByRole("button", { name: "border-box" }).press("Enter");
  await expect(lab.getByTestId("box-content")).toHaveText("172 px");
  expect(await width("box-border")).toBe(200);
  expect(await width("box-content")).toBe(172);
  await lab.getByRole("slider", { name: /margin/ }).press("End");
  expect(await width("box-extent")).toBe(264);
  await lab.getByRole("slider", { name: /padding/ }).press("End");
  expect(await width("box-content")).toBe(116);
  await lab.getByRole("button", { name: "Вернуть исходные значения" }).click();
  expect(await width("box-extent")).toBe(228);
});
test("Flexbox: 320 px помещают три пункта; 319 px переносят последний вдоль выбранной оси", async ({
  page,
}) => {
  const lab = await open(page, "web-flex"),
    slider = lab.getByRole("slider");
  const measure = () =>
    lab
      .getByTestId("flex-preview")
      .locator("span")
      .evaluateAll((els) =>
        els.map((el) => {
          const { x, y } = el.getBoundingClientRect();
          return { x, y };
        }),
      );
  await expect(slider).toHaveValue("320");
  const row = await measure();
  expect(row[2].x - row[0].x).toBe(220);
  expect(row[2].y).toBe(row[0].y);
  await slider.press("ArrowLeft");
  await expect(slider).toHaveValue("319");
  const wrap = await measure();
  expect(wrap[2].y).toBeGreaterThan(wrap[0].y);
  await lab.getByRole("button", { name: /Столбец/ }).click();
  const col = await measure();
  expect(col[2].x).toBeGreaterThan(col[0].x);
  expect(col[2].y).toBe(col[0].y);
  await lab.getByRole("button", { name: "Прижать к концу" }).click();
  const aligned = await measure();
  expect(aligned[2].y).toBeGreaterThan(aligned[0].y);
  await slider.press("ArrowRight");
  const stacked = await measure();
  expect(stacked[2].x).toBe(stacked[0].x);
  expect(stacked[2].y - stacked[0].y).toBe(220);
});
test("Grid: реальная ширина и промежуток определяют порог третьей колонки", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const lab = await open(page, "web-grid");
  const measure = () =>
    lab
      .getByTestId("grid-preview")
      .locator("span")
      .evaluateAll(
        (items) =>
          new Set(items.map((item) => item.getBoundingClientRect().left)).size,
      );
  for (const [width, count] of [
    [291, 1],
    [292, 2],
    [444, 3],
  ]) {
    await lab.getByRole("button", { name: width + " px", exact: true }).click();
    await expect(lab.getByRole("status")).toContainText(
      "Колонок: " + count + ".",
    );
    expect(await measure()).toBe(count);
  }
  await lab.getByRole("slider", { name: /gap/ }).press("ArrowRight");
  expect(await measure()).toBe(2);
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
});
