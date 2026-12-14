import { expect, test } from "@playwright/test";
import { tracks } from "../src/content/catalog";

test("главная и каждое направление доступны на узком экране", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?home=1");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  for (const track of tracks) {
    await page.goto("/learn/" + track.id);
    await expect(
      page.getByRole("heading", { name: track.title }).first(),
    ).toBeVisible();
    const lesson = track.lessons[0];
    await page
      .getByRole("link", {
        name: new RegExp(lesson.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
      })
      .first()
      .click();
    await expect(page).toHaveURL(
      new RegExp("/learn/" + track.id + "/" + lesson.id),
    );
    await expect(
      page.getByRole("heading", { name: lesson.title }).first(),
    ).toBeVisible();
  }
});

test("неверный ответ не засчитывается, правильный сохраняется, заметка читается после перезагрузки", async ({
  page,
  request,
}) => {
  const track = tracks[0],
    lesson = track.lessons[0];
  const incorrect =
    (lesson.exercise.answer + 1) % lesson.exercise.choices.length;
  const state = async () => (await request.get("/api/state")).json();
  await page.goto("/learn/" + track.id + "/" + lesson.id);
  await page.getByRole("radio").nth(incorrect).check();
  await page.getByRole("button", { name: "Проверить ответ" }).click();
  await expect(page.getByRole("status")).toContainText(/неверно/i);
  expect((await state()).completed).not.toContain(lesson.id);
  await page.getByRole("radio").nth(lesson.exercise.answer).check();
  await page.getByRole("button", { name: "Проверить ответ" }).click();
  await expect(page.getByRole("status")).toContainText("Верно!");
  expect((await state()).completed).toContain(lesson.id);
  await page.goto("/notes");
  await page.getByLabel("Заголовок", { exact: true }).fill("Заметка QA");
  await page
    .getByLabel("Текст заметки", { exact: true })
    .fill("Проверка сохранения.");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Сохранено");
  await page.reload();
  await expect(
    page.getByText("Заметка QA", { exact: true }).first(),
  ).toBeVisible();
  const notes = await request.get("/api/notes");
  expect((await notes.json()).notes).toEqual(
    expect.arrayContaining([expect.objectContaining({ title: "Заметка QA" })]),
  );
});

test("песочница: три вкладки и изолированный предварительный просмотр", async ({
  page,
}) => {
  await page.goto("/sandbox");
  const tabs = page.getByRole("tab");
  await expect(tabs).toHaveCount(3);
  const client = page.getByRole("tab", { name: "Фронтенд", exact: false });
  await client.click();
  await expect(client).toHaveAttribute("aria-selected", "true");
  const preview = page.locator("iframe[sandbox]");
  await expect(preview).toBeVisible();
  expect((await preview.getAttribute("sandbox"))?.split(/\s+/)).not.toContain(
    "allow-same-origin",
  );
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", { name: "Запустить доверенный JavaScript" })
    .click();
  const result = page.frameLocator("iframe[sandbox]");
  await result.getByRole("button", { name: "Показать сообщение" }).click();
  await expect(result.getByText("Обработчик сработал!")).toBeVisible();
  await expect(
    page.getByText(/Нажатие зарегистрировано/).first(),
  ).toBeVisible();
});

for (const [width, height] of [
  [390, 844],
  [768, 1024],
  [1280, 720],
  [1920, 1080],
  [2560, 1440],
  [2560, 1080],
  [3440, 1440],
]) {
  test(
    "главная помещается в " + width + "×" + height,
    async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height });
      await page.goto("/?home=1");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width + 2);
      if (process.env.ACADEMY_SCREENSHOTS)
        await page.screenshot({
          path: testInfo.outputPath("home-" + width + "x" + height + ".png"),
        });
    },
  );
}
