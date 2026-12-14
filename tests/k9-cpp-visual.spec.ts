import { test, expect, type Page } from "@playwright/test";
import { courseBlocks } from "../src/content/course";

async function open(page: Page, id: string) {
  const block = courseBlocks("cpp").find(({ block }) => block.id === id);
  if (!block?.block.visual) throw Error(`Урок ${id} не содержит модель`);
  const ready = page.waitForResponse(
    (resp) => new URL(resp.url()).pathname === "/api/state" && resp.ok(),
  );
  await page.goto(block.href);
  await ready;
  return page.locator("#theory section[aria-label]").first();
}

test("C++: перед указателями объяснены имена и индексы без разыменования", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const reference = await open(page, "cpp-b09");
  await expect(reference).not.toContainText("nullptr");
  await reference
    .getByRole("button", { name: "Увеличить через r" })
    .press("Enter");
  await expect(reference.getByRole("status")).toContainText(
    "x = 5, r = 5, y = 9",
  );
  await reference.getByRole("button", { name: "Присвоить r = y" }).click();
  await reference.getByRole("button", { name: "Увеличить через r" }).click();
  await expect(reference.getByRole("status")).toContainText(
    "x = 10, r = 10, y = 9",
  );
  const board = await open(page, "cpp-b11");
  await expect(board).not.toContainText("*p");
  await expect(board.getByRole("status")).toContainText("5, 8");
  await board.getByRole("button", { name: "Столбцы" }).click();
  await board.getByRole("button", { name: "board[1][1] = 1" }).click();
  await expect(board.getByRole("status")).toContainText("0 + 1 = 1");
  await expect(board.getByRole("status")).toContainText("7, 1, 5");
  await expect(page.locator("main")).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
});

test("C++: у ссылки сохраняется цель, адрес за границей не даёт прочитать данные", async ({
  page,
}) => {
  const lab = await open(page, "cpp-b14");
  const up = lab.getByRole("button", { name: "Увеличить значение через *p" });
  await expect(up).toBeDisabled();
  await lab.getByRole("button", { name: "y = 9" }).click();
  await up.click();
  await lab.getByRole("button", { name: "Увеличить через r" }).click();
  await expect(lab.getByRole("status")).toContainText("*p = 10");
  await expect(lab.getByRole("status")).toContainText("r = 5");
  const array = await open(page, "cpp-b15");
  const next = array.getByRole("button", { name: /Сдвинуть указатель/ });
  await expect(next).toBeDisabled();
  await array.getByRole("button", { name: "items[2] = 16" }).click();
  await next.click();
  await expect(array.getByRole("status")).toContainText("здесь нет элемента");
  await expect(next).toBeDisabled();
  await expect(
    array.getByRole("button", { name: "Увеличить значение через *p" }),
  ).toBeDisabled();
});

test("C++: жизнь массива длины один и перенос в таблицу 2 × 3", async ({
  page,
}) => {
  const heap = await open(page, "cpp-b17");
  const allocate = heap.getByRole("button", { name: "Выделить память" });
  const free = heap.getByRole("button", { name: "Освободить память" });
  const write = heap.getByRole("button", { name: "Записать 9 в конец" });
  await expect(free).toBeDisabled();
  await heap.getByRole("button", { name: "n = 1" }).click();
  await allocate.click();
  await expect(heap.getByRole("status")).toContainText("data[0] = 0");
  await write.click();
  await expect(heap.getByRole("status")).toContainText("data[0] = 9");
  await free.click();
  await expect(heap.getByRole("status")).toContainText("Объектов больше нет");
  await expect(free).toBeDisabled();
  await expect(write).toBeDisabled();
  await heap.getByRole("button", { name: "Обнулить указатель" }).click();
  await expect(allocate).toBeEnabled();
  const resize = await open(page, "cpp-b18");
  await resize.getByRole("button", { name: "Увеличить до 2 × 3" }).click();
  await expect(resize.getByRole("status")).toContainText("Индекс: 5");
  await resize.getByRole("button", { name: /a\[1\]/ }).click();
  await expect(resize.getByRole("status")).toContainText("0 × 3 + 1 = 1");
});
