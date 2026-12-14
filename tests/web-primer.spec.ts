import { test, expect } from "@playwright/test";

test("ИТ: переключение селектора меняет только нужные строки", async ({
  page,
}) => {
  await page.goto("/manuals/frontend/it");
  const primer = page
    .locator("details")
    .filter({
      has: page.getByText("С нуля · Как CSS находит нужную строку", {
        exact: true,
      }),
    })
    .last();
  await primer.getByText("С нуля · Как CSS находит нужную строку").click();
  const first = primer.getByText("Занятие в 10:00", { exact: true });
  const second = primer.getByText("Возьми тетрадь", { exact: true });
  await primer.getByRole("button", { name: "p", exact: true }).click();
  await expect(first).toHaveCSS("font-weight", "800");
  await primer.getByRole("button", { name: "notice", exact: true }).click();
  await expect(second).toHaveCSS("font-weight", "400");
  await primer.getByRole("button", { name: ".notice", exact: true }).click();
  await expect(first).toHaveCSS("font-weight", "400");
  await expect(second).toHaveCSS("font-weight", "800");
  await expect(primer.getByRole("status")).toContainText("Верно");
  await primer.getByRole("button", { name: "Сбросить" }).click();
  await expect(second).toHaveCSS("font-weight", "400");
  await expect(primer.getByRole("status")).toBeEmpty();
});

test("Фронтенд: относительный путь зависит от вложенности текущего файла", async ({
  page,
}) => {
  await page.goto("/manuals/frontend/frontend");
  const primer = page
    .locator("details")
    .filter({
      has: page.getByText("С нуля · Как связать страницы сайта", {
        exact: true,
      }),
    })
    .last();
  await primer.getByText("С нуля · Как связать страницы сайта").click();
  await primer
    .getByRole("button", { name: "pages/index.html", exact: true })
    .click();
  await expect(
    primer.getByText("pages/pages/index.html", { exact: true }),
  ).toBeVisible();
  await primer
    .getByRole("button", { name: "../index.html", exact: true })
    .click();
  await expect(primer.getByRole("status")).toContainText("Верно");
  await primer
    .getByRole("link", { name: "Сделать ссылку внутри страницы" })
    .click();
  await expect(page).toHaveURL(/\/sandbox\?exercise=skip-doc$/);
});
