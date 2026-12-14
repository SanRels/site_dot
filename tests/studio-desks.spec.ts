import { expect, test } from "@playwright/test";
import { tracks } from "../src/content/catalog";
import { exerciseIds } from "../src/components/playground/exercises";
import { cppIndex } from "../src/content/cpp-index";

test("Поиск: быстрый переход, смена раздела и выход из пустого результата", async ({
  page,
}) => {
  await page.goto("/search");
  const input = page.getByRole("searchbox", { name: "Поиск по академии" });
  await expect(input).toBeFocused();
  await expect(page.getByText("Быстрый переход к разделам")).toBeVisible();
  expect(await page.locator("main a.unit").count()).toBeLessThan(20);
  await page.getByRole("button", { name: "CSS Grid", exact: true }).click();
  await expect(input).toHaveValue("CSS Grid");
  const select = page.getByRole("group", { name: "Где искать" });
  await select.getByRole("button", { name: /^Программа/ }).click();
  await expect(page.locator("main a.unit").first()).toHaveAttribute(
    "href",
    /^\/manuals\//,
  );
  await input.fill("no-results__dfec3a4d10");
  await expect(
    page.getByRole("heading", { name: "Совпадений нет." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Сбросить поиск" }).click();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("");
  await expect(select.getByRole("button", { name: /^Всё/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("Практика: свёрнутые группы не теряют проверяемые задачи и список всех уроков", async ({
  page,
}) => {
  await page.goto("/practice");
  const tasks = page.locator("section.labList");
  const links = tasks.locator("a.labLink");
  const count = exerciseIds.length + cppIndex.length + 1;
  await expect(links).toHaveCount(count);
  expect(await tasks.locator("a.labLink:visible").count()).toBeLessThanOrEqual(
    9,
  );
  for (const toggle of await tasks.locator("details > summary").all())
    await toggle.click();
  await expect(tasks.locator("a.labLink:visible")).toHaveCount(count);
  const lessons = page.locator('main a[href^="/learn/"][href$="#task"]');
  await expect(lessons).toHaveCount(6);
  await page
    .getByRole("button", { name: /Показать все задания уроков/ })
    .click();
  await expect(lessons).toHaveCount(
    tracks.reduce((n, t) => n + t.lessons.length, 0),
  );
  const select = page.getByRole("group", { name: "Направление", exact: true });
  await select.getByRole("button", { name: "Фронтенд" }).click();
  await expect(links).toHaveCount(exerciseIds.length);
  const filter = page.getByLabel("Поиск по теме или заданию");
  await filter.fill("карточк");
  await expect(links.first()).toBeVisible();
  await expect(tasks.locator("a.labLink:not(:visible)")).toHaveCount(0);
  await page.getByRole("button", { name: "Очистить фильтр" }).click();
  await select.getByRole("button", { name: "Все направления" }).click();
  await expect(links).toHaveCount(count);
  await expect(page.locator("#terminal-labs code")).toHaveCount(4);
});

test("Заметки: оформление выделения сохраняется после перезагрузки и остаётся безопасным текстом", async ({
  page,
  request,
  baseURL,
}) => {
  if (!baseURL) throw new Error("Нужен адрес тестового сервера.");
  const marker = "Тест форматирования " + Date.now();
  const headers = { origin: new URL(baseURL).origin };
  const created = await request.post("/api/notes", {
    headers,
    data: { id: crypto.randomUUID(), title: marker, body: "Фрагмент" },
  });
  expect(created.ok()).toBeTruthy();
  const { note } = await created.json();
  try {
    await page.goto("/notes?id=" + encodeURIComponent(note.id));
    const input = page.getByLabel("Текст заметки", { exact: true });
    await expect(input).toHaveValue("Фрагмент");
    await input.selectText();
    await page.getByRole("button", { name: "Полужирный", exact: true }).click();
    await expect(input).toHaveValue("**Фрагмент**");
    await expect(page.locator("main .prose strong")).toHaveText("Фрагмент");
    await input.fill(
      "**Фрагмент**\n\n<script>document.title='не запускать'</script>",
    );
    await page.getByRole("button", { name: "Сохранить", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Сохранено");
    await page.reload();
    await expect(page.locator("main .prose strong")).toHaveText("Фрагмент");
    await expect(page.locator("main .prose script")).toHaveCount(0);
    await expect(page).not.toHaveTitle("не запускать");
  } finally {
    await request.delete("/api/notes?id=" + encodeURIComponent(note.id), {
      headers,
    });
  }
});

test("Поиск: справочник целиком доступен с клавиатуры, в том числе после 80-го результата", async ({
  page,
}) => {
  await page.goto("/search");
  const group = page.getByRole("group", { name: "Где искать" });
  await group.getByRole("button", { name: /^Справочник/ }).click();
  const links = page.locator('main a.unit[href^="/learn/"]');
  const more = page.getByRole("button", { name: /^Показать ещё/ });
  const total = tracks.reduce((n, track) => n + track.lessons.length, 0);
  await expect(links).toHaveCount(Math.min(24, total));
  for (let offset = 24; offset < total; offset += 24) {
    await more.press("Enter");
    await expect(links.nth(offset)).toBeFocused();
    await expect(links).toHaveCount(Math.min(offset + 24, total));
  }
  await expect(more).toHaveCount(0);
  await group.getByRole("button", { name: /^Всё/ }).click();
  await group.getByRole("button", { name: /^Справочник/ }).click();
  await expect(links).toHaveCount(Math.min(24, total));
});
