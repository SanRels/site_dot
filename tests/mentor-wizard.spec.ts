import { test, expect, type Page } from "@playwright/test";

// Полностью подменяем локальные ответы в этом браузере. Ни один запрос к
// сервису, моделям или реальному хранилищу пользователя не должен уйти.
async function fixture(page: Page) {
  let enabled = false;
  const settings: Record<string, unknown> = {};
  const installed = ["example-local:3b"];
  const pulls: unknown[] = [];
  const chats: Record<string, unknown>[] = [];
  await page.route("**/api/**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const post = req.method() === "POST";
    if (path === "/api/state") {
      if (post) {
        Object.assign(settings, req.postDataJSON().settings);
        enabled = settings.localMentorEnabled === true;
      }
      return route.fulfill({
        json: post ? { ok: true } : { settings, completed: [], attempts: [] },
      });
    }
    if (path === "/api/mentor/sessions" && !post)
      return route.fulfill({ json: { sessions: [], more: false } });
    if (path === "/api/mentor-history")
      return route.fulfill({ json: { messages: [], more: false } });
    if (path === "/api/mentor/setup") {
      if (!post)
        return route.fulfill({
          json: {
            enabled,
            pinnedOff: false,
            installed: true,
            compatible: enabled ? true : null,
            reachable: enabled ? true : null,
            version: enabled ? "0.18.1" : null,
          },
        });
      const input = req.postDataJSON();
      pulls.push(input);
      installed.push(input.model);
      return route.fulfill({
        contentType: "application/x-ndjson",
        body: '{"status":"downloading","completed":1,"total":2}\n{"status":"verifying"}\n{"status":"success"}\n',
      });
    }
    if (path === "/api/mentor") {
      if (post) {
        chats.push(req.postDataJSON());
        return route.fulfill({
          contentType: "text/plain; charset=utf-8",
          body: "Проверочная строка из тестовой фикстуры",
        });
      }
      return route.fulfill({
        json: enabled
          ? { available: true, models: installed }
          : { available: false, models: [], reason: "disabled" },
      });
    }
    return route.abort();
  });
  return { pulls, chats };
}
test("Мастер: выбор не загружает модель, согласие привязано к выбору, пробный ответ без истории", async ({
  page,
}) => {
  const { pulls, chats } = await fixture(page);
  await page.goto("/mentor");
  await page.getByText("Настроить Ollama", { exact: true }).click();
  await page.getByRole("button", { name: "Включить наставника" }).click();
  const button = page.getByRole("button", { name: "Скачать модель" });
  const consent = page.getByRole("checkbox", { name: /Подтверждаю загрузку/ });
  await expect(button).toBeDisabled();
  await consent.check();
  await expect(button).toBeEnabled();
  await page.getByRole("button", { name: /Qwen3.5 4B/ }).click();
  await expect(consent).not.toBeChecked();
  await expect(button).toBeDisabled();
  expect(pulls).toEqual([]);
  await consent.check();
  await button.click();
  await expect(
    page.getByText(/Модель найдена в Ollama и выбрана/),
  ).toBeVisible();
  expect(pulls).toEqual([{ model: "qwen3.5:4b", confirm: true }]);
  expect(chats).toEqual([]);
  await page.getByRole("button", { name: "Проверить первый ответ" }).click();
  await expect(page.getByText(/Первый ответ получен/)).toBeVisible();
  expect(chats).toHaveLength(1);
  expect(chats[0]).toMatchObject({
    model: "qwen3.5:4b",
    mode: "quick",
    remember: false,
  });
  expect(chats[0]).not.toHaveProperty("context");
  await page.reload();
  await expect(
    page.getByRole("button", { name: "qwen3.5:4b", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByText("Настроить Ollama", { exact: true }).click();
  await page.getByRole("button", { name: "Выключить наставника" }).click();
  await expect(
    page.getByText("Наставник выключен", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Список моделей не запрашивался")).toBeVisible();
  expect(pulls).toHaveLength(1);
});
test("Контекст по согласию: без черновика работы, обычная установленная модель, настройка режима", async ({
  page,
}) => {
  const { pulls, chats } = await fixture(page);
  await page.goto("/mentor?work=cpp-12");
  await page.getByText("Настроить Ollama", { exact: true }).click();
  await page.getByRole("button", { name: "Включить наставника" }).click();
  const context = page.getByRole("checkbox", {
    name: /Приложить условие работы/,
  });
  await expect(context).not.toBeChecked();
  const question = page.locator("#mentor-question");
  await question.fill("Объясни указатель.");
  const send = page.getByRole("button", { name: "Спросить", exact: true });
  await send.click();
  await expect(question).toHaveValue("");
  expect(chats[0]).toMatchObject({
    model: "example-local:3b",
    mode: "quick",
    context: "",
    level: "beginner",
  });
  await page.getByRole("button", { name: "Углублённый", exact: true }).click();
  await page.getByRole("button", { name: "Есть опыт", exact: true }).click();
  await context.check();
  await question.fill("Помоги проверить память.");
  await send.click();
  await expect(question).toHaveValue("");
  expect(chats[1]).toMatchObject({ mode: "deep", level: "intermediate" });
  expect(chats[1].context).toContain("Динамическая память");
  await expect(context).not.toBeChecked();
  expect(pulls).toHaveLength(0);
});
