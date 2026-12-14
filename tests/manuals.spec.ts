import { cppCheckpoints } from "../src/content/manuals/cpp-checkpoints";
import { checkpoints } from "../src/content/manuals/checkpoints";
import { expect, test, type Page } from "@playwright/test";
import {
  manualWorks,
  subjects,
  subjectHref,
  workHref,
  worksOf,
} from "../src/content/manuals";

async function open(page: Page, path: string) {
  const hydrated = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === "/api/state" &&
      r.request().method() === "GET" &&
      r.ok(),
  );
  const response = await page.goto(path);
  await hydrated;
  expect(response?.status(), path).toBe(200);
  await expect(page.locator("main h1").first()).toBeVisible();
}

test("Программа: отдельные маршруты ИТ, фронтенда, алгоритмов, проекта и DevOps", async ({
  page,
}) => {
  await open(page, "/manuals");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Программа обучения",
  );
  for (const track of ["cpp", "frontend", "devops"]) {
    await expect(
      page.locator('main a[href="/manuals/' + track + '"]').first(),
    ).toBeVisible();
  }
  for (const subject of subjects) {
    const href = subjectHref(subject);
    await open(page, "/manuals/" + subject.track);
    await page
      .locator('main a[href="' + href + '"]')
      .first()
      .click();
    await expect(page).toHaveURL((url) => url.pathname === href);
    await expect(page.locator("main h1")).toHaveText(subject.title);
    for (const work of worksOf(subject)) {
      await expect(
        page.locator('main a[href="' + workHref(work) + '"]').first(),
      ).toBeVisible();
    }
    const other = manualWorks.filter((w) => w.discipline !== subject.id);
    for (const link of await page
      .locator('main a[href^="/manuals/"]')
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("href")))) {
      expect(
        other.some((w) => workHref(w) === link),
        link ?? "",
      ).toBe(false);
    }
    if (!worksOf(subject).length) {
      await expect(page.locator("main")).toContainText(
        /нет|пока|не [а-яё]+|ожида/iu,
      );
      await expect(page.getByLabel("Черновик решения")).toHaveCount(0);
    }
  }
});

test("Методички: теория до практики, пошаговые подсказки, изолированные черновики без фиктивного зачёта", async ({
  page,
  request,
}) => {
  const state = async () => (await request.get("/api/state")).json();
  const before = await state();
  const work = manualWorks.find((w) => w.discipline === "algorithms")!;
  const other = manualWorks.find((w) => w.discipline === "cpp-project")!;
  const read = async (id: string) =>
    (await request.get("/api/studio-state?key=mw_" + id)).json();
  const untouched = await read(other.id);
  await open(page, workHref(work));
  const main = page.locator("main");
  await expect(main.locator("h1")).toHaveText(work.title);
  await expect(main).toContainText(work.source.label);
  await expect(main).toContainText(work.source.locator);
  // Операторы *p, int** и угловые скобки в C++ нельзя терять при выводе.
  await expect(main).toContainText(work.theory);
  const headings = await main.locator("h2").allTextContents();
  const theory = headings.findIndex((x) => x.includes("Теория"));
  const practice = headings.findIndex((x) => x.includes("Практика"));
  const review = headings.findIndex((x) => x.includes("Самопроверка"));
  expect(
    theory >= 0 && theory < practice && practice < review,
    headings.join(", "),
  ).toBe(true);
  await expect(
    main.getByText(work.hints[0], { exact: false }),
  ).not.toBeVisible();
  await main.getByRole("button", { name: /Открыть подсказку/ }).click();
  await expect(main.getByText(work.hints[0], { exact: false })).toBeVisible();
  await expect(
    main.getByText(work.hints[1], { exact: false }),
  ).not.toBeVisible();
  const field = page.getByLabel("Черновик решения");
  await expect(field).toBeEnabled();
  const question = cppCheckpoints[work.id];
  await expect(main).toContainText(question.question);
  await expect(main.locator(".codebox pre code").first()).toHaveText(
    work.example.code,
  );
  await main.locator('input[name="diagnostic"]').nth(question.answer).check();
  await main
    .getByRole("button", { name: "Проверить ответ", exact: true })
    .click();
  await expect(main).toContainText("Верно!");
  await expect
    .poll(async () => (await read(work.id)).value?.attempts?.at(-1))
    .toBe(question.answer);
  const marker = "const int n = 7; // черновик " + Date.now();
  await field.fill(marker);
  const checks = main.getByRole("checkbox");
  await expect(checks).toHaveCount(work.criteria.length);
  for (const box of await checks.all()) await box.check();
  await expect
    .poll(async () => (await read(work.id)).value)
    .toMatchObject({
      draft: marker,
      checks: expect.any(Array),
    });
  await expect
    .poll(async () => (await read(work.id)).value.checks.length)
    .toEqual(work.criteria.length);
  await open(page, workHref(other));
  await expect(field).toBeEnabled();
  await expect(field).not.toHaveValue(marker);
  expect(await read(other.id)).toEqual(untouched);
  await open(page, workHref(work));
  await expect(field).toHaveValue(marker);
  for (const box of await checks.all()) await expect(box).toBeChecked();
  const after = await state();
  expect(after.attempts).toEqual(before.attempts);
  expect(after.completed).toEqual(before.completed);
});

test("Методички: локальное чтение без внешних запросов и горизонтального сдвига", async ({
  page,
  baseURL,
}) => {
  const extra: string[] = [];
  await page.context().route(/^https?:\/\//, async (route) => {
    const origin = new URL(route.request().url()).origin;
    if (origin === new URL(baseURL!).origin) return route.continue();
    extra.push(origin);
    await route.abort("internetdisconnected");
  });
  for (const width of [390, 768, 1280, 1920, 2560, 3440]) {
    await page.setViewportSize({
      width,
      height:
        width < 1280
          ? 844
          : width === 1280
            ? 720
            : width === 1920
              ? 1080
              : 1440,
    });
    await open(
      page,
      workHref(manualWorks.find((w) => w.discipline === "algorithms")!),
    );
    await expect(page.getByLabel("Черновик решения")).toBeEnabled();
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width + 1);
  }
  expect(extra).toEqual([]);
});

test("Указатель меняет выбранную переменную, но не допускает запись по nullptr", async ({
  page,
}) => {
  await open(page, "/manuals/cpp/algorithms");
  await page
    .locator("main summary")
    .filter({ hasText: "адрес и значение" })
    .click();
  const write = page.getByRole("button", { name: "*p = 42;", exact: true });
  await page.getByRole("button", { name: "&y", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "&y", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await write.click();
  await expect(page.getByText("p → y = 42", { exact: true })).toBeVisible();
  await expect(page.getByText("x = 7", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "nullptr", exact: true }).click();
  await expect(write).toBeDisabled();
});

test("DevOps: самостоятельный маршрут отделён от дополнительных тренировок", async ({
  page,
}) => {
  await open(page, "/manuals/devops/devops");
  const main = page.locator("main");
  await expect(
    main.getByRole("table", { name: "Мой прогресс по DevOps" }),
  ).toBeVisible();
  await expect(main).toContainText("node examples/devops-labs/main.mjs logs");
  await expect(main).toContainText("node examples/devops-labs/main.mjs git");
});

test("DevOps: прямая ссылка, выбор среды, диагностика и переход только после подтверждения", async ({
  page,
  request,
}) => {
  const [first, second] = manualWorks.filter((w) => w.discipline === "devops");
  const journal = async () =>
    (
      await (
        await request.get("/api/studio-state?key=mw_devops_journal")
      ).json()
    ).value;
  const read = async () => (await request.get("/api/state")).json();
  const before = await read();
  await open(page, workHref(second));
  const main = page.locator("main");
  await expect(main).toContainText("Вначале заверши предыдущее занятие");
  const field = page.getByLabel("Черновик решения");
  await expect(field).not.toBeVisible();
  await open(page, workHref(first));
  const start = main.getByRole("button", { name: "Перейти к практике" });
  const os = main.getByLabel("Операционная система");
  const tools = main.getByLabel("Доступные инструменты");
  await expect(os).toBeEnabled();
  await expect(start).toBeDisabled();
  await os.fill("Arch Linux");
  await tools.fill("Bash, Git");
  await start.click();
  const confirm = main.getByRole("button", { name: "Подтвердить усвоение" });
  await expect(confirm).toBeDisabled();
  const quiz = checkpoints[first.id];
  const options = main.locator('input[name="diagnostic"]');
  await expect(options).toHaveCount(quiz.options.length);
  const check = main.getByRole("button", {
    name: "Проверить ответ",
    exact: true,
  });
  await options.nth((quiz.answer + 1) % quiz.options.length).check();
  await check.click();
  await field.fill(
    "Я проверил команды и сравнил полученный результат с ожидаемым.",
  );
  for (const label of first.criteria)
    await main.getByRole("checkbox", { name: label }).check();
  await expect(confirm).toBeDisabled();
  await options.nth(quiz.answer).check();
  await check.click();
  await expect(confirm).toBeEnabled();
  await field.fill("   ");
  await expect(confirm).toBeDisabled();
  await field.fill(
    "Я проверил команды и сравнил полученный результат с ожидаемым.",
  );
  await confirm.click();
  await expect.poll(journal).toMatchObject({
    os: "Arch Linux",
    tools: "Bash, Git",
    completed: [{ id: first.id, date: expect.any(String) }],
  });
  await open(page, workHref(second));
  await expect(main.getByLabel("Операционная система")).toHaveValue(
    "Arch Linux",
  );
  await expect(main.getByLabel("Доступные инструменты")).toHaveValue(
    "Bash, Git",
  );
  await expect(main).not.toContainText("Вначале заверши предыдущее занятие");
  const after = await read();
  expect(after.attempts).toEqual(before.attempts);
  expect(after.completed).toEqual(before.completed);
});

test("Обучение с нуля: выбор селектора не переносится из ИТ во фронтенд", async ({
  page,
}) => {
  await open(page, "/manuals/frontend/it");
  const main = page.locator("main");
  await main
    .locator("summary")
    .filter({ hasText: "Как CSS находит нужную строку" })
    .click();
  await main.getByRole("button", { name: ".notice", exact: true }).click();
  await expect(
    main.getByRole("button", { name: ".notice", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await main.locator('a[href="/manuals/frontend"]').first().click();
  await main.locator('a[href="/manuals/frontend/frontend"]').first().click();
  await main
    .locator("summary")
    .filter({ hasText: "Как связать страницы сайта" })
    .click();
  await expect(
    main.getByRole("button", { name: "../index.html", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await expect(main.getByText("Выбери путь", { exact: true })).toBeVisible();
  await expect(
    main.getByRole("button", { name: ".notice", exact: true }),
  ).toHaveCount(0);
});
