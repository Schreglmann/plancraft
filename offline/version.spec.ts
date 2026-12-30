import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
const { version } = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);

test("shows the loaded frontend build in the header, even offline", async ({
  page,
  context,
}) => {
  const revision = process.env.PLANCRAFT_BUILD_REVISION?.slice(0, 7);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  const badge = page.getByLabel("Plancraft-Version", { exact: true });
  await expect(badge).toBeVisible({ timeout: 5000 });
  await expect(badge).toContainText(`v${version}`);
  if (revision) await expect(badge).toContainText(revision);
  const text = await badge.innerText();
  const project = page.getByRole("button", { name: "Projekte", exact: true });
  for (const width of [320, 390, 1032, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    const rect = (await badge.boundingBox())!;
    await expect(project).toBeVisible();
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.x + rect.width).toBeLessThanOrEqual(width);
    expect(rect.y + rect.height).toBeLessThanOrEqual(
      (await page.locator("header").boundingBox())!.height,
    );
    expect(
      await page.locator("header").evaluate((el) => el.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  try {
    await page.reload();
    await expect(badge).toHaveText(text.replace(/\s+/g, " "));
  } finally {
    await context.setOffline(false);
  }
});
