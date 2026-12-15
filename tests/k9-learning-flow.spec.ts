import { expect, test } from "@playwright/test";
import { courseBlocks, courseTracks } from "../src/content/course";

for (const track of courseTracks) {
  test(
    "Курс " +
      track +
      ": ответы, подсказки, самостоятельная попытка и сохранение в своём направлении",
    async ({ page, request }) => {
      const { block, href } = courseBlocks(track)[0];
      const main = page.locator("main");
      const result = async () => {
        const res = await request.get("/api/course-check?track=" + track);
        expect(res.ok()).toBe(true);
        const data = await res.json();
        return data.results.find(
          (r: { blockId: string }) => r.blockId === block.id,
        );
      };
      const previous = await result();
      await page.goto(href);
      const check = main.locator("#checks");
      const submit = check.getByRole("button", { name: "Проверить ответы" });
      await expect(submit).toBeDisabled();
      const groups = check.locator("fieldset");
      await expect(groups).toHaveCount(block.checks.length);
      for (const [i, q] of block.checks.entries()) {
        await expect(groups.nth(i).locator("legend")).toContainText(q.question);
        await groups
          .nth(i)
          .getByRole("radio")
          .nth(i === 0 ? (q.answer + 1) % q.options.length : q.answer)
          .check();
      }
      await submit.click();
      await expect(check.getByRole("status")).toContainText("Есть ошибки");
      await expect(check.locator('[data-correct="false"]')).toHaveCount(1);
      await groups
        .first()
        .getByRole("radio")
        .nth(block.checks[0].answer)
        .check();
      await submit.click();
      await expect(check.getByRole("status")).toContainText(
        "Проверка пройдена и сохранена",
      );
      await expect.poll(result).toMatchObject({
        passed: true,
        attempts: (previous?.attempts ?? 0) + 2,
      });
      const practice = main.locator("#practice");
      const show = practice.getByRole("button", { name: "Открыть разбор" });
      await expect(show).toBeDisabled();
      await practice
        .getByRole("button", { name: "Показать подсказку" })
        .click();
      await expect(
        practice.getByRole("list", { name: "Подсказки" }).getByRole("listitem"),
      ).toHaveCount(1);
      await practice
        .getByRole("button", { name: "Следующая подсказка" })
        .click();
      await expect(
        practice.getByRole("list", { name: "Подсказки" }).getByRole("listitem"),
      ).toHaveCount(2);
      await practice.getByRole("checkbox", { name: /Я попробовал/ }).check();
      await show.click();
      await expect(practice.locator("#course-practice-solution")).toBeVisible();
      await practice.getByRole("checkbox", { name: /Я попробовал/ }).uncheck();
      await expect(practice.locator("#course-practice-solution")).toBeHidden();
      await page.reload();
      await expect.poll(result).toEqual({
        blockId: block.id,
        passed: true,
        attempts: (previous?.attempts ?? 0) + 2,
      });
      for (const other of courseTracks.filter((x) => x !== track)) {
        const data = await (
          await request.get("/api/course-check?track=" + other)
        ).json();
        expect(
          data.results.some((r: { blockId: string }) => r.blockId === block.id),
        ).toBeFalsy();
        const mixed = href.replace(
          "/course/" + track + "/",
          "/course/" + other + "/",
        );
        expect((await request.get(mixed)).status()).toBe(404);
      }
    },
  );
}
test("Из DevOps не предлагаются карточки задач C++ и фронтенда при переходе в практику", async ({
  page,
}) => {
  await page.goto("/practice?track=devops");
  const main = page.locator("main");
  await expect(
    main
      .getByRole("group", { name: "Направление", exact: true })
      .getByRole("button", { name: "DevOps", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(main.locator('a[href^="/learn/devops/"]').first()).toBeVisible();
  await expect(
    main.locator(
      'a[href^="/learn/frontend/"],a[href^="/learn/cpp/"],.labLink:not([data-track="devops"])',
    ),
  ).toHaveCount(0);
});

test("Карточка из курса: фронтенд не попадает в очередь и прямую ссылку из DevOps", async ({
  page,
}) => {
  const { block, href } = courseBlocks("frontend")[0];
  const main = page.locator("main");
  await page.goto(href);
  const check = main.locator("#checks");
  for (const [i, q] of block.checks.entries())
    await check
      .locator("fieldset")
      .nth(i)
      .getByRole("radio")
      .nth(q.answer)
      .check();
  await check.getByRole("button", { name: "Проверить ответы" }).click();
  const saved = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/flashcards") && r.request().method() === "POST",
  );
  await check
    .getByRole("button", { name: "Добавить вопрос в карточки" })
    .first()
    .click();
  const { card } = await (await saved).json();
  expect(card.trackId).toBe("frontend");
  expect(card.front).toBe(block.checks[0].question);
  await main.locator('a[href="/review?track=frontend"]').first().click();
  const decks = main.getByRole("navigation", { name: "Колоды направления" });
  await expect(decks.getByRole("link", { name: "Фронтенд" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await page.goto("/review?track=frontend&card=" + card.id);
  const record = main.getByRole("region", { name: "Карточка из поиска" });
  await expect(record).toContainText(card.front);
  await record.getByRole("button", { name: "Открыть ответ карточки" }).click();
  await expect(record).toContainText(block.checks[0].why);
  await decks.getByRole("link", { name: "DevOps" }).click();
  await expect(decks.getByRole("link", { name: "DevOps" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(main).not.toContainText(card.front);
  for (const other of ["devops", "cpp", "personal"]) {
    await page.goto("/review?track=" + other + "&card=" + card.id);
    await expect(record).toContainText("Карточка не найдена");
    await expect(main).not.toContainText(card.front);
  }
});

test("Практика по фронтенду: проверяется только ответ, зачёт темы не меняется", async ({
  page,
  request,
}) => {
  const track = "frontend";
  const item = courseBlocks(track).find(({ block }) => block.practice.verify);
  if (!item || !item.block.practice.verify)
    throw Error(
      "Для фронтенда нужна хотя бы одна проверка небольшого результата",
    );
  const verify = item.block.practice.verify;
  const progress = async () =>
    (await request.get("/api/course-check?track=frontend")).json();
  const initial = await progress();
  await page.goto(item.href);
  const form = page.getByRole("region", {
    name: "Проверить небольшой результат",
  });
  await expect(form).toContainText(verify.prompt);
  const input = form.getByRole("textbox", { name: "Твой результат" });
  const check = form.getByRole("button", { name: "Сверить результат" });
  await expect(check).toBeDisabled();
  await input.fill("Неверный ответ проверки");
  await check.click();
  await expect(form.getByRole("status")).toContainText("Пока не совпадает");
  await input.fill(verify.expected[0]);
  await expect(form.getByRole("status")).toHaveText("");
  await check.click();
  await expect(form.getByRole("status")).toContainText(verify.explanation);
  expect(await progress()).toEqual(initial);
});
