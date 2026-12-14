import { expect, test } from "@playwright/test";

test("Наставник без Ollama: учебный разбор не имитирует ответ и ведёт на нужную практику", async ({
  page,
}) => {
  const asks: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && new URL(r.url()).pathname === "/api/mentor")
      asks.push(r.url());
  });
  await page.goto("/mentor");
  const guide = page.getByRole("region", { name: "С чего начать проверку" });
  await expect(guide.getByText("Разбор без ИИ")).toBeVisible();
  await expect(guide.getByRole("link")).toHaveAttribute(
    "href",
    "/manuals/cpp/algorithms/cpp-11",
  );
  await guide.getByRole("button", { name: "DevOps" }).click();
  await expect(guide.getByText(/Код 404/)).toBeVisible();
  await guide.getByRole("button", { name: "Фронтенд" }).focus();
  await page.keyboard.press("Enter");
  await expect(guide.getByText(/Кнопка не реагирует/)).toBeVisible();
  await page.getByText("Как подключить Ollama без подписки").click();
  await expect(
    page.getByText("ollama pull qwen2.5-coder:7b", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Проверить подключение" }).click();
  await expect(
    page.getByRole("button", { name: "Проверить подключение" }),
  ).toBeEnabled();
  await guide.getByRole("link").click();
  await expect(page).toHaveURL(/\/manuals\/frontend\/frontend\/frontend-08$/);
  expect(asks).toEqual([]);
});
