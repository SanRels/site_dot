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
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/?home=1", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const capture = async (name: string) => {
    const path = testInfo.outputPath(name);
    try {
      await page.screenshot({ path });
    } catch (error) {
      if (
        !(error instanceof Error) ||
        !error.message.includes("Unable to capture screenshot")
      )
        throw error;
      await page.screenshot({ path });
    }
  };
  const start = Date.now();
  for (const delay of [0, 1000, 3000, 5000, 10000, 30000]) {
    const remaining = start + delay - Date.now();
    if (remaining > 0)
      await new Promise((resolve) => setTimeout(resolve, remaining));
    await capture("home-" + delay + "ms.png");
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
    await capture(route.replaceAll("/", "-") + ".png");
  }
});
