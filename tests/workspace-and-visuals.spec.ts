import { expect, test } from "@playwright/test";

test("разделитель урока работает с клавиатуры и запоминает ширину", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/learn/cpp/cpp-build");
  const splitter = page.getByRole("separator", {
    name: "Ширина рабочей панели",
  });
  await expect(splitter).toBeVisible();
  const original = Number(await splitter.getAttribute("aria-valuenow"));
  expect(original).toBeGreaterThanOrEqual(26);
  expect(original).toBeLessThanOrEqual(55);
  const oldWidth = await page.request.get("/api/state");
  expect(oldWidth.ok()).toBeTruthy();
  const next = original < 54 ? original + 2 : original - 2;
  const persisted = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/state") &&
      response.request().method() === "POST",
  );
  await splitter.press(original < 54 ? "ArrowRight" : "ArrowLeft");
  await expect(splitter).toHaveAttribute("aria-valuenow", String(next));
  expect((await persisted).ok()).toBeTruthy();
  await page.reload();
  await expect(splitter).toHaveAttribute("aria-valuenow", String(next));
  await page.getByRole("button", { name: "Конспект", exact: true }).click();
  const note = page.getByLabel("Текст заметки");
  await note.fill("Конспект из рабочего пространства.");
  await expect
    .poll(async () =>
      (await (await page.request.get("/api/notes")).json()).notes.some(
        (n: { id: string; body: string }) =>
          n.id === "lesson-cpp-build" &&
          n.body === "Конспект из рабочего пространства.",
      ),
    )
    .toBe(true);
});

test("сортировка меняет состояние, доходит до результата и сбрасывается", async ({
  page,
}) => {
  await page.goto("/learn/cpp");
  const experiment = page.getByRole("region", { name: "Учебный эксперимент" });
  const button = experiment.getByRole("button", { name: "Сравнить пару" });
  await button.click();
  await expect(experiment.getByRole("status")).toContainText(
    "обменяли местами",
  );
  for (let i = 1; i < 15; i++) await button.click();
  await expect(button).toBeDisabled();
  await expect(experiment.getByRole("status")).toContainText(
    "Массив отсортирован.",
  );
  await expect(experiment.getByRole("listitem")).toHaveText([
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
  ]);
  await experiment.getByRole("button", { name: "Сбросить" }).click();
  await expect(button).toBeEnabled();
  await expect(experiment.getByRole("status")).toContainText(
    "Ещё нет сравнений.",
  );
});
