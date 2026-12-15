import { expect, test } from "@playwright/test";

test("Поиск с клавиатуры открывает личную карточку, не меняя повторение", async ({
  page,
  request,
  baseURL,
}) => {
  if (!baseURL) throw new Error("Нужен адрес локального сервера.");
  const headers = { origin: new URL(baseURL).origin };
  const created = await request.post("/api/flashcards", {
    headers,
    data: {
      front: "Ёж: учебный маркер",
      back: "Перенос ритма между разделами.",
    },
  });
  expect(created.ok()).toBe(true);
  const { card } = await created.json();
  try {
    const scored = await request.post("/api/flashcards", {
      headers,
      data: { action: "review", id: card.id, rating: "good" },
    });
    expect(scored.ok()).toBe(true);
    const { card: before } = await scored.json();
    await page.goto("/progress");
    await expect(
      page.getByText(/^\d+ из \d+ опубликованных уроков зачтено/),
    ).toBeVisible();
    await page.keyboard.press("Control+k");
    await expect(page).toHaveURL(/\/search$/);
    const input = page.getByRole("searchbox", { name: "Поиск по академии" });
    await expect(input).toBeFocused();
    await input.fill("ритма еж");
    await page
      .getByRole("link", { name: /Карточка.*Ёж: учебный маркер/ })
      .click();
    const preview = page.getByRole("region", { name: "Карточка из поиска" });
    await expect(preview.getByText("Ёж: учебный маркер")).toBeVisible();
    await expect(
      preview.getByText("Перенос ритма между разделами."),
    ).not.toBeVisible();
    await preview
      .getByRole("button", { name: "Открыть ответ карточки" })
      .click();
    await expect(
      preview.getByText("Перенос ритма между разделами."),
    ).toBeVisible();
    const { cards } = await (await request.get("/api/flashcards")).json();
    expect(cards.find((c: { id: string }) => c.id === card.id)).toMatchObject({
      dueAt: before.dueAt,
      streak: before.streak,
      lastReviewedAt: before.lastReviewedAt,
    });
  } finally {
    await request.delete("/api/flashcards?id=" + encodeURIComponent(card.id), {
      headers,
    });
  }
});

test("Локальные занятия DevOps находятся через поиск", async ({ page }) => {
  await page.goto("/search");
  await page
    .getByRole("searchbox", { name: "Поиск по академии" })
    .fill("gzip chmod");
  await page.getByRole("link", { name: /Занятия в терминале Linux/ }).click();
  const section = page.getByRole("region", {
    name: "Четыре занятия в терминале Linux",
  });
  await expect(section).toBeVisible();
  await expect(section.locator("code")).toHaveCount(4);
  await expect(
    section.getByText("node examples/devops-labs/main.mjs backup", {
      exact: true,
    }),
  ).toBeVisible();
});
