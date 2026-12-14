import { expect, test } from "@playwright/test";
import { tracks } from "../src/content/catalog";

test("главная: реальный прогресс, сохранённый урок и статический режим", async ({
  page,
  request,
  baseURL,
}) => {
  const headers = { origin: new URL(baseURL!).origin };
  const state = async () => {
    const response = await request.get("/api/state");
    expect(response.ok()).toBe(true);
    return (await response.json()) as {
      completed: string[];
      attempts: unknown[];
      settings: Record<string, string>;
    };
  };
  const original = await state();
  const catalog = tracks.flatMap((t) => t.lessons);
  const completed = catalog.filter((l) =>
    original.completed.includes(l.id),
  ).length;
  const track = tracks.find((t) => t.id === "devops")!;
  const pending = track.lessons.filter(
    (l) => !original.completed.includes(l.id),
  );
  expect(pending.length).toBeGreaterThan(1);
  const [lesson, following] = pending;
  const current = "/learn/" + track.id + "/" + lesson.id;

  await page.goto("/?home=1");
  await expect(page.locator("#academy-hero-title")).toHaveText(
    "Изучи разработку с нуля до профи",
  );
  await expect(page.locator("main [aria-busy=false]")).toBeVisible();
  if (
    !completed &&
    !original.attempts.length &&
    !original.settings.lastLesson
  ) {
    await expect(
      page.getByRole("link", { name: "Начать обучение", exact: true }),
    ).toHaveAttribute(
      "href",
      "/learn/" + tracks[0].id + "/" + tracks[0].lessons[0].id,
    );
  }
  for (const entry of tracks) {
    await expect(
      page
        .locator("#directions")
        .getByRole("link", { name: entry.title, exact: true }),
    ).toHaveAttribute("href", "/learn/" + entry.id);
  }
  await page.goto("/settings");
  await page.getByRole("button", { name: "Без 3D", exact: true }).click();
  await expect
    .poll(async () => (await state()).settings.graphics)
    .toBe("static");
  try {
    await page.goto(current);
    await expect
      .poll(async () => (await state()).settings.lastLesson)
      .toBe(current);
    await page.goto("/?home=1");
    const resume = page.getByRole("link", {
      name: "Продолжить обучение",
      exact: true,
    });
    const progress = page.getByRole("link", { name: /Мой прогресс/ });
    await expect(resume).toHaveAttribute("href", current);
    await expect(progress).toContainText(
      new RegExp("Завершено\\s*" + completed + "(?!\\d)"),
    );
    await expect(page.locator("main canvas")).toHaveCount(0);
    await resume.click();
    await expect(page).toHaveURL(new URL(current, baseURL!).href);
    const answer = page.getByRole("button", {
      name: "Проверить ответ",
      exact: true,
    });
    await page
      .getByRole("radio")
      .nth((lesson.exercise.answer + 1) % lesson.exercise.choices.length)
      .check();
    await answer.click();
    await expect(page.getByRole("status")).toContainText(/неверно/i);
    await page.goto("/?home=1");
    await expect(resume).toHaveAttribute("href", current);
    await expect(progress).toContainText(
      new RegExp("Завершено\\s*" + completed + "(?!\\d)"),
    );
    await resume.click();
    await page.getByRole("radio").nth(lesson.exercise.answer).check();
    await answer.click();
    await expect(page.getByRole("status")).toContainText("Верно!");
    await page.goto("/?home=1");
    await expect(resume).toHaveAttribute(
      "href",
      "/learn/" + track.id + "/" + following.id,
    );
    await expect(progress).toContainText(
      new RegExp("Завершено\\s*" + (completed + 1) + "(?!\\d)"),
    );
  } finally {
    const restore = await request.post("/api/state", {
      headers,
      data: {
        settings: {
          graphics: original.settings.graphics ?? "auto",
          lastSession: original.settings.lastSession ?? "",
          lastLesson: original.settings.lastLesson ?? "",
        },
      },
    });
    expect(restore.ok()).toBe(true);
  }
});
