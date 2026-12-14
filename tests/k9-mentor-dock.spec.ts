import { expect, test } from "@playwright/test";
import { courseBlocks } from "../src/content/course";

test("Наставник в блоке: выделение, раздельный контекст, только по нажатию, сворачивание", async ({
  page,
}) => {
  const posted: Array<{ trackId: string; lessonId: string; context: string }> =
    [];
  // Synthetic transport only. SQLite scope lookup and the lesson are real.
  await page.route("**/api/mentor", async (route) => {
    if (route.request().method() === "POST") {
      posted.push(route.request().postDataJSON());
      return route.fulfill({
        contentType: "text/plain",
        body:
          "Тестовый транспорт\n\n" +
          String.fromCharCode(96).repeat(3) +
          "cpp\nint a = 1;\n" +
          String.fromCharCode(96).repeat(3),
      });
    }
    return route.fulfill({ json: { available: true, models: ["qwen3.5:9b"] } });
  });
  const { href, block, module } = courseBlocks("frontend")[0];
  await page.goto(href);
  const dock = page.locator("#mentor-dock");
  const source = page
    .locator('[data-mentor-ready="true"] #theory .preserve')
    .first();
  await expect(source).toBeVisible({ timeout: 25_000 });
  const original = await source.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    return selection.toString().slice(0, 70);
  });
  const menu = page.getByRole("group", { name: "Помощь с выделением" });
  await menu.getByRole("button", { name: "Объяснить проще" }).click();
  await expect(dock).toBeVisible();
  const question = dock.locator("#mentor-question");
  await expect(question).toHaveValue(/простыми словами/);
  await expect(dock.getByLabel("Код или ошибка")).toHaveValue(
    new RegExp(original.replace(/[.*+?^$|{}()[\]\\]/g, "\\$&")),
  );
  await expect(
    dock.getByRole("checkbox", { name: /Приложить условие работы/ }),
  ).toBeChecked();
  await dock.getByRole("button", { name: "На весь экран" }).click();
  await expect(dock).toHaveAttribute("data-full", "true");
  await page.keyboard.press("Escape");
  await expect(dock).toHaveAttribute("data-full", "false");
  await dock.getByRole("button", { name: "Закрыть панель наставника" }).click();
  await expect(dock).toBeHidden();
  await page.getByRole("button", { name: "Открыть наставника" }).click();
  await expect(question).toHaveValue(/простыми словами/);
  expect(posted.length).toBe(0);
  await dock.getByRole("button", { name: "Спросить", exact: true }).click();
  await expect(question).toHaveValue("");
  await expect(
    dock.locator("article[data-role=assistant] pre code"),
  ).toContainText("int a");
  expect(posted).toHaveLength(1);
  expect(posted[0]).toMatchObject({ trackId: "frontend", lessonId: block.id });
  expect(posted[0].context).toContain(original);
  expect(posted[0].context).toContain(block.title);
  expect(posted[0].context).toContain(module.title);
  await page.goto("/mentor?work=devops-01");
  await expect(page.locator("#mentor-question")).toHaveValue("");
  await expect(
    page.locator('[aria-label="Подключение и диалог"]'),
  ).not.toContainText(original);
  expect(posted).toHaveLength(1);
});

test("Monaco: действие берёт только выделенные символы и не переносит их в соседнюю вкладку", async ({
  page,
}) => {
  const asks: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && new URL(r.url()).pathname === "/api/mentor")
      asks.push(r.url());
  });
  await page.goto("/sandbox?track=cpp");
  const editor = page.getByRole("textbox", { name: "Редактор кода" });
  await expect(page.locator(".monaco-editor:visible")).toBeVisible({
    timeout: 25_000,
  });
  await editor.focus();
  await page.keyboard.press("Control+Home");
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  const menu = page.getByRole("group", { name: "Помощь с выделением" });
  await menu.getByRole("button", { name: "Объяснить выделенный код" }).click();
  const dock = page.locator("#mentor-dock");
  await expect(dock.locator("#mentor-question")).toHaveValue(/построчно/);
  await expect(dock.getByLabel("Код или ошибка")).toHaveValue(/^.{2}$/s);
  await page.getByRole("tab", { name: "DevOps", exact: true }).click();
  await expect(dock).toBeHidden();
  await page.getByRole("button", { name: "Открыть наставника" }).click();
  await expect(dock.locator("#mentor-question")).toHaveValue("");
  await expect(dock.getByLabel("Код или ошибка")).toHaveValue("");
  expect(asks).toEqual([]);
});
