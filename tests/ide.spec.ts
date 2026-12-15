import { expect, test, type Page } from "@playwright/test";
import { markup } from "../src/components/playground/markup";
import { cppIndex } from "../src/content/cpp-index";

async function enter(page: Page, source: string) {
  await expect(page.locator(".monaco-editor:visible")).toBeVisible({
    timeout: 15000,
  });
  const field = page.getByRole("textbox", { name: "Редактор кода" });
  await field.focus();
  await page.keyboard.press("Control+A");
  await page.keyboard.insertText(source);
}

const answers: Record<keyof typeof markup, string> = {
  "search-form":
    '<form id="search"><label for="q">Найти</label><input id="q" name="q" required><button>Искать</button></form><p id="status" role="status"></p>',
  "radio-filter":
    '<form><fieldset><legend>Состояние</legend><label><input type="radio" name="state" value="open" checked>Открыт</label><label><input type="radio" name="state" value="closed">Закрыт</label></fieldset></form>',
  "skip-doc":
    '<a href="#manual">К содержанию</a><nav>Разделы</nav><main id="manual" tabindex="-1"><h1>Инструкция</h1></main>',
  "status-table":
    '<table><caption>Время, мс</caption><thead><tr><th scope="col">Узел</th><th scope="col">мс</th></tr></thead><tbody><tr><th scope="row">API</th><td>21</td></tr><tr><th scope="row">Web</th><td>35</td></tr></tbody></table>',
  "details-help":
    "<details open><summary>Как начать?</summary><p>Открой урок.</p></details><details><summary>Как сохранить?</summary><p>Дождись записи.</p></details>",
  "event-target":
    '<ul id="tasks"><li data-id="a">Код<button type="button" data-action="done"><strong>Готово</strong></button></li><li data-id="b">Тест<button type="button" data-action="done"><strong>Готово</strong></button></li></ul>',
};
for (const id of Object.keys(answers) as (keyof typeof markup)[]) {
  test(
    "Разметка: стартовый и исправленный документ · " + id,
    async ({ page }) => {
      await page.goto("/sandbox?exercise=" + id);
      await page
        .getByRole("button", { name: "index.html", exact: true })
        .click();
      const check = page.getByRole("button", {
        name: "Проверить упражнение",
        exact: true,
      });
      await check.click();
      await expect(
        page.locator('[aria-live="polite"] ul li').first(),
      ).toBeVisible();
      await enter(page, answers[id]);
      await check.click();
      await expect(
        page.getByText("Все локальные проверки пройдены."),
      ).toBeVisible();
    },
  );
}

test("Рабочая область: размеры, граница, вкладки, сохранение, режим без JS", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/sandbox?track=frontend");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const frame = page.frameLocator('iframe[title="Предпросмотр сайта"]');
  await button("index.html").click();
  await expect(
    frame.getByRole("button", { name: "Показать сообщение" }),
  ).toBeVisible();
  await frame.getByRole("button").click();
  await expect(frame.locator("#result")).toBeEmpty();
  await button("Планшет").click();
  await expect
    .poll(() =>
      frame
        .locator("body")
        .evaluate((el) => el.ownerDocument.defaultView?.innerWidth),
    )
    .toBe(768);
  await page.getByLabel("Ширина в пикселях").fill("1012");
  await page.getByLabel("Высота в пикселях").fill("610");
  await button("Применить размеры").click();
  await expect
    .poll(() =>
      frame.locator("body").evaluate((el) => {
        const win = el.ownerDocument.defaultView;
        return [win?.innerWidth, win?.innerHeight];
      }),
    )
    .toEqual([1012, 610]);
  const handle = page.getByRole("separator", {
    name: "Ширина панели редактора",
  });
  await handle.press("Home");
  await expect(handle).toHaveAttribute("aria-valuenow", "30");
  await button("Открыть файл style.css").click();
  await enter(page, "body { color: rgb(17, 26, 34); }");
  await expect(frame.locator("body")).toHaveCSS("color", "rgb(17, 26, 34)");
  await page.keyboard.press("Alt+Digit1");
  await expect(button("index.html")).toHaveAttribute("aria-pressed", "true");
  await button("Файлы проекта").click();
  await expect(button("Файлы проекта")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await page.getByRole("tab", { name: "C++", exact: true }).click();
  await expect(button("C++17")).toBeVisible();
  await button("C++17").click();
  await page.getByRole("tab", { name: "Фронтенд" }).click();
  await expect(frame.locator("body")).toHaveCSS("color", "rgb(17, 26, 34)");
  await expect
    .poll(
      async () =>
        (
          await (
            await page.request.get("/api/studio-state?key=sandbox.layout")
          ).json()
        ).value,
    )
    .toMatchObject({
      width: 1012,
      height: 610,
      split: 30,
      explorer: false,
      standard: "c++17",
      mode: "frontend",
    });
  await page.reload();
  await expect(handle).toHaveAttribute("aria-valuenow", "30");
  await expect(button("Файлы проекта")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(frame.locator("body")).toHaveCSS("color", "rgb(17, 26, 34)");
  for (const width of [390, 768, 1280, 1920, 2560, 3440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width + 2);
  }
  await button("Компьютер").click();
  await button("Файлы проекта").click();
  page.once("dialog", (d) => d.accept());
  await button("Восстановить пример").click();
  await handle.press("Home");
  for (let i = 0; i < 10; i++) await handle.press("ArrowRight");
  await expect(handle).toHaveAttribute("aria-valuenow", "50");
});

test("Консоль ограничивает вывод, остановка возвращает статичный просмотр", async ({
  page,
}) => {
  await page.goto("/sandbox?track=frontend");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("script.js").click();
  await enter(
    page,
    'document.querySelector("#result").textContent = "Проверка"; console.log("я".repeat(900));',
  );
  page.once("dialog", (d) => d.accept());
  await button("Запустить доверенный JavaScript").click();
  const frame = page.frameLocator('iframe[title="Предпросмотр сайта"]');
  await expect(frame.locator("#result")).toHaveText("Проверка");
  await expect(page.locator('details pre [data-level="log"]')).toHaveText(
    "[log] " + "я".repeat(512),
  );
  await button("Очистить консоль").click();
  await expect(page.getByText("Сообщений нет.")).toBeVisible();
  await button("Остановить предпросмотр").click();
  await expect(frame.locator("#result")).toBeEmpty();
  page.once("dialog", (d) => d.accept());
  await button("Восстановить пример").click();
  await button("index.html").click();
  await expect
    .poll(
      async () =>
        (
          await (
            await page.request.get("/api/studio-state?key=sandbox.web.free")
          ).json()
        ).value?.["script.js"],
    )
    .toContain("Нажатие зарегистрировано");
});

test("Все публичные задания C++ доступны без публикации скрытых данных", async ({
  request,
  page,
}) => {
  const res = await request.get("/api/cpp-exercise");
  const { exercises } = await res.json();
  expect(exercises.map((x: { id: string }) => x.id)).toEqual(
    cppIndex.map((x) => x.id),
  );
  for (const item of exercises) expect(item).not.toHaveProperty("cases");
  const last = cppIndex.at(-1)!;
  await page.goto("/sandbox?track=cpp&exercise=" + last.id);
  await expect(page.getByRole("heading", { name: last.title })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Проверить программу" }),
  ).toBeDisabled();
});
