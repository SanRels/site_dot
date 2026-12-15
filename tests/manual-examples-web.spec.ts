import { test, expect } from "@playwright/test";
import { works } from "../src/content/manuals/frontend";

function ownExample(id: string) {
  const work = works.find((entry) => entry.id === id);
  if (!work) throw new Error("Не найден разбор: " + id);
  return work.example.code;
}

test.beforeEach(async ({ page }) => {
  // Только собственные примеры из поставки. Нет доступа к сети, данным приложения или пользовательским черновикам.
  await page.route("**/*", (route) => route.abort());
});

test("Разметка: заголовок, список, цель ссылки, обязательная почта и данные таблицы", async ({
  page,
}) => {
  await page.setContent(ownExample("frontend-01"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await page.setContent(ownExample("frontend-02"));
  const hash = await page.locator("nav a[href^='#']").getAttribute("href");
  await expect(page.locator(hash!)).toHaveCount(1);
  await expect(page.getByRole("img")).toHaveAccessibleName(/Склад/);
  await page.setContent(ownExample("frontend-06"));
  const mail = page.getByLabel("Почта читателя");
  for (const [value, valid] of [
    ["", false],
    ["x", false],
    ["mail@example.org", true],
  ] as const) {
    await mail.fill(value);
    expect(
      await mail.evaluate((input: HTMLInputElement) => input.checkValidity()),
    ).toBe(valid);
  }
  await expect(
    page.getByRole("table", { name: "Курсы" }).getByRole("rowheader"),
  ).toHaveText("HTML");
});

test("Типографика, сетка из макета и две точные границы медиазапросов", async ({
  page,
}) => {
  await page.setContent(
    '<nav><a href="#a">Меню</a></nav><div class="profile" style="width:600px"></div><div class="gallery"></div>',
  );
  for (const id of ["frontend-03", "frontend-04", "frontend-05"])
    await page.addStyleTag({ content: ownExample(id) });
  await expect(page.getByRole("link")).toHaveCSS("color", "rgb(24, 84, 151)");
  await expect(page.locator(".profile")).toHaveCSS(
    "grid-template-columns",
    "196px 392px",
  );
  for (const [width, count] of [
    [767, 1],
    [768, 2],
    [1023, 2],
    [1024, 3],
  ]) {
    await page.setViewportSize({ width, height: 640 });
    expect(
      await page
        .locator(".gallery")
        .evaluate(
          (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
        ),
    ).toBe(count);
  }
});

test("Видимый клавиатурный фокус и ограничение движения", async ({ page }) => {
  await page.setContent('<button class="tile">Показать</button>');
  await page.addStyleTag({ content: ownExample("frontend-07") });
  const tile = page.getByRole("button");
  await page.keyboard.press("Tab");
  await expect(tile).toBeFocused();
  await expect(tile).not.toHaveCSS("transform", "none");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(tile).toHaveCSS("transform", "none");
});

test("Два последовательных события click и пути ресурсов при размещении в подпапке", async ({
  page,
}) => {
  await page.setContent(ownExample("frontend-08"));
  const toggle = page.getByRole("button");
  const info = page.locator("#info");
  await expect(info).toBeHidden();
  await toggle.click();
  await expect(info).toBeVisible();
  await toggle.click();
  await expect(info).toBeHidden();
  // Разбираем ссылки без загрузки внешних файлов.
  const paths = await page.evaluate((html) => {
    const doc = new DOMParser().parseFromString(html, "text/html");
    return [...doc.querySelectorAll("link,script,a")].map(
      (el) =>
        new URL(
          (el.getAttribute("href") || el.getAttribute("src"))!,
          "https://example.invalid/site/",
        ).pathname,
    );
  }, ownExample("frontend-09"));
  expect(paths).toEqual([
    "/site/style.css",
    "/site/script.js",
    "/site/sps.html",
  ]);
});

test("ИТ: подключение CSS, прямой потомок и различимый фокус", async ({
  page,
}) => {
  await page.setContent(ownExample("it-03"));
  await expect(page.locator("link[rel=stylesheet]")).toHaveAttribute(
    "href",
    "styles.css",
  );
  await expect(page.locator(".card li")).toHaveCount(2);
  await page.setContent(ownExample("it-04"));
  await expect(page.getByText("Сегодня")).toHaveCSS(
    "color",
    "rgb(129, 44, 32)",
  );
  await expect(page.getByText("Завтра")).toHaveCSS("color", "rgb(21, 84, 123)");
  await page.setContent(ownExample("it-07"));
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button")).toHaveCSS("outline-width", "3px");
  await expect(page.getByRole("status")).toBeEmpty();
});

test("ИТ: схлопывание пустых колонок и направление меню на широком экране", async ({
  page,
}) => {
  await page.setContent(
    '<div class="shelf" style="width:720px"><article>А</article><article>Б</article></div><div class="guide"><nav class="guide__menu"></nav></div>',
  );
  const css = ownExample("it-06");
  await page.addStyleTag({ content: css });
  const card = page.getByRole("article").first();
  await expect(card).toHaveCSS("width", "354px");
  await page.addStyleTag({ content: css.replace("auto-fit", "auto-fill") });
  await expect(card).toHaveCSS("width", "171px");
  await page.addStyleTag({ content: ownExample("it-08") });
  for (const [width, axis] of [
    [375, "row"],
    [1440, "column"],
  ] as const) {
    await page.setViewportSize({ width, height: 640 });
    await expect(page.getByRole("navigation")).toHaveCSS(
      "flex-direction",
      axis,
    );
  }
});

test("ИТ: пошаговый пример возвращает число вместо склеенных строк", async ({
  page,
}) => {
  await page.setContent(ownExample("it-13"));
  await page.getByRole("button").click();
  await expect(page.locator("#result")).toHaveText("5");
});
