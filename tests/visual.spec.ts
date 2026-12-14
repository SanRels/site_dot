import { expect, test } from "@playwright/test";
import { tracks } from "../src/content/catalog";

test("визуальные свидетельства студии и учебных экранов", async ({
  page,
}, testInfo) => {
  test.skip(
    !process.env.ACADEMY_VISUAL_EVIDENCE,
    "Снимать при ACADEMY_VISUAL_EVIDENCE=1",
  );
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const start = Date.now();
  for (const delay of [0, 1000, 3000, 5000, 10000, 30000]) {
    const remaining = start + delay - Date.now();
    if (remaining > 0)
      await new Promise((resolve) => setTimeout(resolve, remaining));
    await page.screenshot({
      path: testInfo.outputPath("home-" + delay + "ms.png"),
    });
  }
  for (const route of [
    "learn",
    ...tracks.map((t) => "learn/" + t.id),
    "learn/" + tracks[0].id + "/" + tracks[0].lessons[0].id,
    "sandbox",
    "practice",
    "projects",
    "progress",
    "notes",
    "review",
    "mentor",
    "settings",
  ]) {
    await page.goto("/" + route);
    await expect(page.locator("main")).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath(route.replaceAll("/", "-") + ".png"),
      fullPage: true,
    });
  }
});
