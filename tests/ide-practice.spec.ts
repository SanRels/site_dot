import { test, expect, type Page } from "@playwright/test";
import {
  layouts,
  layoutIds,
  type LayoutId,
} from "../src/components/playground/layout-practice";
import { formIds, type FormId } from "../src/components/playground/forms";

const styles: Record<LayoutId, string> = {
  "frame-ratio": "figure {height:auto;aspect-ratio:16/9}",
  "reading-column":
    ".stage{box-sizing:border-box;max-width:640px;margin-inline:auto}",
  "grid-rail":
    "@media(min-width:721px){.stage{grid-template-columns:180px 1fr}aside{grid-row:span 2}}",
  "code-scroll": "pre{overflow-x:auto}",
  "box-budget": ".stage { box-sizing: border-box; }",
  "toolbar-edges":
    ".stage {display:flex; align-items:center; justify-content:space-between;}",
  "flex-tags": ".stage {display:flex; flex-wrap:wrap;gap:12px;}",
  "grid-lead":
    "@media(min-width:601px){.stage{grid-template-columns:1fr 1fr} article:first-child{grid-column:1/-1}}",
  "reading-type": "h1{font-size:clamp(18px,4vw,36px);line-height:1.5}",
  "long-identifier": "code {overflow-wrap:anywhere;}",
  "cascade-alarm": ".stage .state.alarm{color:#a02040; font-weight:700;}",
  "touch-actions":
    ".stage{display:flex;gap:12px;}button{min-width:44px;min-height:44px;}",
  "flex-ratio": "aside{flex:1}article{flex:3}",
  "center-dialog": ".stage {display:grid;place-items:center;}",
};
const documents: Record<FormId, string> = {
  "opt-in-reset":
    '<form><label for="rules">Условия</label><input id="rules" name="rules" type="checkbox" value="yes" required><label for="news">Новости</label><input type="checkbox" name="news" id="news" value="weekly"></form>',
  "select-languages":
    '<form><label for="lang">Языки</label><select id="lang" name="lang" multiple required><option value="ru" selected>Русский</option><option value="en">Английский</option><option value="de" selected>Немецкий</option></select></form>',
  "seats-range":
    '<form><label>Места<input id="seats" name="seats" type="number" min="1" max="8" required></label></form>',
  "time-slot":
    '<form><label for="slot">Начало</label><input id="slot" name="slot" type="time" min="09:00" max="17:30" step="1800" required></form>',
  "multiple-tags":
    '<form><label><input type="checkbox" name="tag" value="web" checked>Сайт</label><label><input type="checkbox" name="tag" value="ops">DevOps</label><label><input type="checkbox" name="tag" value="cpp" checked>C++</label></form>',
  "immutable-ticket":
    '<form><label>Номер<input name="ticket" value="A-204" readonly></label><label>Ответственный<input name="owner" value="Анна"></label><label>Пометка<input name="memo" disabled></label></form>',
  "choose-direction":
    '<form><label>Направление<select required name="track" id="track"><option value="">Выбери</option><option value="cpp">С++</option><option value="frontend">Фронтенд</option><option value="devops">DevOps</option></select></label></form>',
  "contact-list":
    '<form><label>Получатели<input id="emails" name="emails" type="email" multiple required></label></form>',
};

const mistakes: Partial<Record<FormId | LayoutId, [string, string, string]>> = {
  "frame-ratio": ["aspect-ratio:16/9", "height:360px", "320 px:"],
  "reading-column": ["border-box", "content-box", "738 px:"],
  "grid-rail": ["721px", "720px", "720 px:"],
  "code-scroll": ["overflow-x:auto", "overflow-x:hidden", "360 px:"],
  "opt-in-reset": ['value="weekly"', 'value="yes"', "Подписка сама по себе"],
  "select-languages": ['value="de" selected', 'value="de"', "При открытии"],
};

async function check(
  page: Page,
  id: LayoutId | FormId,
  file: string,
  solution: string,
) {
  await page.goto("/sandbox?exercise=" + id);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button(file).click();
  await expect(page.locator(".monaco-editor:visible")).toBeVisible({
    timeout: 15000,
  });
  const check = button("Проверить упражнение");
  await check.click();
  const problems = page.locator('[aria-live="polite"] ul li');
  await expect(problems.first()).toBeVisible();
  await expect(problems.first()).not.toContainText(
    /не удалось измерить|не завершилась/i,
  );
  async function submit(contents: string) {
    await page.getByRole("textbox", { name: "Редактор кода" }).focus();
    await page.keyboard.press("Control+A");
    await page.keyboard.insertText(contents);
    await expect(problems).toHaveCount(0);
    await check.click();
  }
  const mistake = mistakes[id];
  if (mistake) {
    const [correct, wrong, message] = mistake;
    expect(solution).toContain(correct);
    await submit(solution.replace(correct, wrong));
    await expect(problems.filter({ hasText: message }).first()).toBeVisible();
  }
  await submit(solution);
  await expect(
    page.getByText("Все локальные проверки пройдены."),
  ).toBeVisible();
  await expect(page.locator('iframe[aria-hidden="true"]')).toHaveCount(0);
  await expect(
    page.locator('iframe[title="Предпросмотр сайта"]'),
  ).toHaveAttribute("sandbox", "");
  await expect
    .poll(
      async () =>
        (await (await page.request.get("/api/state")).json()).settings[
          "lab_" + id
        ],
    )
    .toBe(true);
}
for (const id of layoutIds) {
  test(
    "CSS: реальные размеры до и после исправления · " + id,
    async ({ page }) => {
      await check(
        page,
        id,
        "style.css",
        layouts[id].files["style.css"] + "\n" + styles[id],
      );
    },
  );
}
for (const id of formIds) {
  test("Форма: нативная проверка и данные · " + id, async ({ page }) => {
    await check(page, id, "index.html", documents[id]);
  });
}
