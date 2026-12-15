import { expect, test } from "@playwright/test";
import {
  subjects,
  subjectHref,
  worksOf,
  workHref,
} from "../src/content/manuals";

test("Выбор дисциплины: карта и три начальных шага без обхода входа в DevOps", async ({
  page,
}) => {
  for (const track of ["cpp", "frontend", "devops"]) {
    await page.goto("/manuals/" + track);
    for (const s of subjects.filter((item) => item.track === track)) {
      const path = page.getByRole("article", { name: s.title, exact: true });
      await expect(path.locator("a").first()).toHaveAttribute(
        "href",
        subjectHref(s),
      );
      const steps = path.locator("li");
      await expect(steps).toHaveCount(3);
      for (const [i, w] of worksOf(s).slice(0, 3).entries()) {
        await expect(steps.nth(i)).toContainText(w.title);
        if (track === "devops")
          await expect(steps.nth(i).locator("a")).toHaveCount(0);
        else
          await expect(steps.nth(i).locator("a")).toHaveAttribute(
            "href",
            workHref(w),
          );
      }
    }
    for (const [width, height] of [
      [390, 844],
      [1920, 1080],
      [3440, 1440],
    ]) {
      await page.setViewportSize({ width, height });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width + 1);
    }
  }
});
