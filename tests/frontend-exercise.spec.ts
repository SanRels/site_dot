import { expect, test } from "@playwright/test";

test("HTML-упражнение отклоняет стартовый файл, затем принимает исправленную карточку", async ({
  page,
}) => {
  await page.goto("/sandbox?exercise=semantic-card");
  await expect(page.getByRole("tab", { name: "Фронтенд" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  const check = page.getByRole("button", {
    name: "Проверить упражнение",
    exact: true,
  });
  await check.click();
  const pass = page.getByText("Все локальные проверки пройдены.", {
    exact: true,
  });
  await expect(pass).toHaveCount(0);
  await expect(
    page.getByText("Карточка <article> должна находиться внутри <main>.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.locator(
      ".monaco-editor:visible, textarea[data-editor-mode=fallback]:visible",
    ),
  ).toBeVisible();
  const editor = page.getByRole("textbox", { name: "Редактор кода" });
  await expect(editor).toBeVisible();
  await editor.focus();
  await page.keyboard.press("Control+A");
  await page.keyboard.insertText(
    "<main><article><h1>Проект</h1><p>Описание.</p><button>Подробнее</button></article></main>",
  );
  await expect(
    page
      .frameLocator('iframe[title="Предпросмотр сайта"]')
      .getByRole("heading", { name: "Проект", exact: true }),
  ).toBeVisible();
  await check.click();
  await expect(pass).toBeVisible();
});

test("CSS-упражнение проверяет реальный Grid на двух ширинах", async ({
  page,
}) => {
  await page.goto("/sandbox?exercise=responsive-grid");
  const check = page.getByRole("button", {
    name: "Проверить упражнение",
    exact: true,
  });
  await check.click();
  await expect(
    page.getByText(/На ширине 360 px нужны три видимые карточки/),
  ).toBeVisible();
  await expect(
    page.getByText(/На ширине 900 px нужны три видимые карточки/),
  ).toBeVisible();
  await page.getByRole("button", { name: "style.css", exact: true }).click();
  await expect(
    page.locator(
      ".monaco-editor:visible, textarea[data-editor-mode=fallback]:visible",
    ),
  ).toBeVisible();
  const editor = page.getByRole("textbox", { name: "Редактор кода" });
  await expect(editor).toBeVisible();
  await editor.focus();
  await page.keyboard.press("Control+A");
  await page.keyboard.insertText(
    ".grid{display:grid;grid-template-columns:1fr;gap:12px}@media (min-width:700px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}",
  );
  await check.click();
  await expect(
    page.getByText("Все локальные проверки пройдены.", { exact: true }),
  ).toBeVisible();
});
