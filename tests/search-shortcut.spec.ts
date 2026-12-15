import { expect, test } from "@playwright/test";

test("Ctrl+K открывает поиск в русской раскладке и повторно переводит фокус", async ({
  page,
}) => {
  const shortcut = async () =>
    page.evaluate(() =>
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "л",
          code: "KeyK",
          ctrlKey: true,
          cancelable: true,
          bubbles: true,
        }),
      ),
    );
  await page.goto("/notes");
  await expect(
    page.getByRole("heading", { name: "Заметки", exact: true }),
  ).toBeVisible();
  await expect.poll(shortcut).toBe(false);
  await expect(page).toHaveURL(/\/search$/);
  const search = page.getByRole("searchbox", { name: "Поиск по академии" });
  await search.fill("vector");
  await search.blur();
  await expect(search).not.toBeFocused();
  await shortcut();
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("vector");
});
