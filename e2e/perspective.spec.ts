import { test, expect } from "@playwright/test";

test("perspective zoom, rotation and picking stay independent of the build raster", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const angle = page.getByRole("combobox", { name: "Kamerawinkel" });
  await expect(angle.locator('[value="perspective"]')).toHaveCount(1, {
    timeout: 1500,
  });
  const canvas = page.locator("main canvas");
  const clip = async () => {
    const a = (await canvas.boundingBox())!;
    return {
      x: a.x + a.width / 2 - 110,
      y: a.y + a.height / 2 - 110,
      width: 220,
      height: 220,
    };
  };
  const frame = async () =>
    page.screenshot({ clip: await clip(), animations: "disabled" });
  const start = await frame();
  await angle.selectOption("perspective");
  const before = await frame();
  expect(before.equals(start)).toBe(false);
  await btn("Vergrößern").click();
  const zoomed = await frame();
  expect(zoomed.equals(before)).toBe(false);
  await canvas.click();
  await expect(page.getByTestId("selection")).toBeVisible();
  await btn("Auswahl aufheben").click();
  const a = await clip();
  await page.mouse.move(a.x + 110, a.y + 110);
  await page.mouse.down();
  await page.mouse.move(a.x + 210, a.y + 105, { steps: 6 });
  await page.mouse.up();
  expect(zoomed.equals(await frame())).toBe(false);
  await btn("Einpassen").click();
  await expect.poll(async () => before.equals(await frame())).toBe(true);
  await btn("Bauen").click();
  await btn("2D-Raster").click();
  await expect(angle).toHaveValue("top");
  await canvas.click();
  await expect(page.getByTestId("selection")).toContainText("Oak Planks");
});

test("perspective picker leaves room for focus reset on a narrow phone", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Bauen").click();
  await btn("Oak Planks hervorheben").click();
  await page
    .locator(".inventory")
    .getByRole("button", { name: "Schließen" })
    .click();
  await page.setViewportSize({ width: 320, height: 568 });
  await page.getByLabel("Kamerawinkel").selectOption("perspective");
  const a = (await page.locator(".views").boundingBox())!,
    b = (await page.locator(".guidebar").boundingBox())!;
  expect(a.x + a.width).toBeLessThan(b.x);
  await btn("Hervorhebung aufheben").click();
});
