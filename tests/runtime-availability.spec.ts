import { expect, test } from "@playwright/test";

test("недоступная среда C++ отключает запуск, DevOps обозначен как черновик", async ({
  page,
  request,
}) => {
  const availability = await request.get("/api/runtime");
  expect(availability.ok()).toBeTruthy();
  expect(await availability.json()).toMatchObject({
    available: false,
    devopsAvailable: false,
  });
  await page.goto("/sandbox");
  await page.getByRole("tab", { name: "C++", exact: true }).click();
  await expect(
    page.getByText("Без изолированного исполнителя запуск выключен."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Скомпилировать", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Скомпилировать и запустить" }),
  ).toBeDisabled();
  await page.getByRole("tab", { name: "DevOps", exact: true }).click();
  await expect(
    page.getByText(/Написанные здесь команды не исполняются/),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /Лаборатория: разбор журнала службы/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Выполнить", exact: true }),
  ).toHaveCount(0);
});
