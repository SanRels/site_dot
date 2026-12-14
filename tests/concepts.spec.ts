import { test, expect, type Page } from "@playwright/test";

async function open(page: Page, name: string) {
  const panel = page.getByRole("region", { name: "Разбор механики" });
  const control = panel.locator("summary").filter({ hasText: name });
  await control.focus();
  await control.press("Enter");
  const section = panel
    .locator("details")
    .filter({ has: page.locator("summary", { hasText: name }) });
  await expect(section).toHaveAttribute("open", "");
  return section;
}

test("C++: передача ресурса, возврат из функции, потеря обновления", async ({
  page,
}) => {
  await page.goto("/learn/cpp");
  const owner = await open(page, "Владение:");
  await owner.getByRole("button", { name: "b = std::move(a)" }).click();
  await owner.getByRole("button", { name: "++*b" }).click();
  await expect(owner.getByRole("status")).toContainText("*b = 8");
  await owner.getByRole("button", { name: "b.reset()" }).click();
  await expect(owner.getByRole("status")).toContainText("уничтожен");
  const stack = await open(page, "Стек вызовов");
  for (let i = 0; i < 7; i++)
    await stack.getByRole("button", { name: "Шаг вперёд" }).click();
  await expect(stack.getByRole("status")).toContainText("3 × 2 = 6");
  const atom = await open(page, "Потерянное обновление");
  for (const name of ["A: load()", "B: load()", "A: store(1)", "B: store(1)"])
    await atom.getByRole("button", { name }).click();
  await expect(atom.getByRole("status")).toContainText("Потеряно обновление");
});

test("Фронтенд: вычисления совпадают с браузером, остановка всплытия не отменяет захват", async ({
  page,
}) => {
  await page.goto("/learn/frontend");
  const flex = await open(page, "Flexbox:");
  await flex.getByRole("slider").press("Home");
  await expect(flex.getByText("A", { exact: true })).toHaveCSS("width", "60px");
  const box = await open(page, "Блочная модель:");
  await box.getByRole("checkbox").check();
  await expect(box.getByText("140 px", { exact: true })).toHaveCSS(
    "width",
    "140px",
  );
  const events = await open(page, "Захват и всплытие");
  const click = events.getByRole("button", { name: "Событие click" });
  await click.click();
  await expect(events.getByRole("status")).toContainText("всплытие");
  await events.getByRole("checkbox").check();
  await click.press("Enter");
  await expect(events.getByRole("status")).toHaveText(
    "Родитель: захват → Кнопка: цель",
  );
});

test("DevOps: TTL, выключение узла и остановка конвейера", async ({ page }) => {
  await page.goto("/learn/devops");
  const dns = await open(page, "DNS:");
  for (const name of [
    "Запросить адрес",
    "Изменить источник",
    "Запросить адрес",
  ])
    await dns.getByRole("button", { name }).click();
  await expect(dns.getByRole("status")).toContainText("192.0.2.1 из кэша");
  for (let i = 0; i < 2; i++)
    await dns.getByRole("button", { name: "+30 секунд" }).click();
  await dns.getByRole("button", { name: "Запросить адрес" }).click();
  await expect(dns.getByRole("status")).toContainText("192.0.2.2 от источника");
  const balancer = await open(page, "Балансировка запросов");
  await balancer.getByRole("checkbox", { name: "Узел 1" }).uncheck();
  await balancer.getByRole("button", { name: "Отправить запрос" }).click();
  await expect(balancer.getByRole("status")).toContainText("узел 2");
  const ci = await open(page, "Конвейер CI/CD");
  for (let i = 0; i < 3; i++)
    await ci.getByRole("button", { name: "Следующий этап" }).click();
  await expect(ci.getByRole("status")).toContainText("Публикация остановлена");
});
