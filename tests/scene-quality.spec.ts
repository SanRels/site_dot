import { expect, test } from "@playwright/test";

test("Статичная заставка остаётся при переключении режима, Canvas соблюдает бюджет", async ({
  browser,
  request,
  baseURL,
}) => {
  const state = await request.get("/api/state");
  expect(state.ok()).toBe(true);
  const original = (await state.json()).settings;
  const settings = async (graphics: string) => {
    const r = await request.post("/api/state", {
      headers: { origin: new URL(baseURL!).origin },
      data: { settings: { graphics } },
    });
    expect(r.ok()).toBe(true);
  };
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 3440, height: 1440 },
    deviceScaleFactor: 2,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  try {
    await settings("static");
    await page.goto("/?home=1");
    await expect(page.locator("main [aria-busy=false]")).toBeVisible();
    const poster = page.locator('[data-hero-scene="poster"]');
    const live = page.locator('[data-hero-scene="canvas"]');
    await expect(poster).toHaveAttribute("data-ready", "false");
    await expect(live.locator("canvas")).toHaveCount(0);
    const supported = await page.evaluate(() => {
      const probe = document.createElement("canvas").getContext("webgl2");
      probe?.getExtension("WEBGL_lose_context")?.loseContext();
      return !!probe;
    });
    test.skip(!supported, "Среда Chromium не поддерживает WebGL 2");
    await settings("auto");
    await page.reload();
    await expect(live).toHaveAttribute("data-ready", "true", {
      timeout: 35000,
    });
    const geometry = await live.locator("canvas").evaluate((element) => {
      const canvas = element as HTMLCanvasElement;
      const rect = canvas.getBoundingClientRect();
      return {
        scale: canvas.width / rect.width,
        surface: canvas.width * canvas.height,
        cssPixels: rect.width * rect.height,
      };
    });
    expect(geometry.scale).toBeGreaterThan(0.98);
    expect(geometry.scale).toBeLessThan(1.51);
    expect(geometry.surface).toBeLessThanOrEqual(
      Math.max(geometry.cssPixels, 1_550_000) + 10_000,
    );
    await expect(poster).toHaveAttribute("data-ready", "true");
    await settings("static");
    await page.reload();
    await expect(poster).toHaveAttribute("data-ready", "false");
    await expect(live.locator("canvas")).toHaveCount(0);
  } finally {
    await settings(original.graphics ?? "auto");
    await context.close();
  }
});
