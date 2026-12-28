import { test, expect } from "@playwright/test";
const sizes = {
  Desktop: [1600, 960],
  MacBook: [1366, 820],
  TabletWide: [1180, 820],
  Tablet: [820, 1180],
  PhoneWide: [844, 390],
  Phone: [390, 844],
};
for (const [name, [width, height]] of Object.entries(sizes))
  test(name, async ({ browser }) => {
    const touch = /Tablet|Phone/.test(name);
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: touch,
    });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.goto("/");
    const canvas = page.locator("canvas");
    await expect(canvas).toHaveAttribute("data-ready", "true", {
      timeout: 3500,
    });
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await expect(button("Vorheriger Layer")).toBeInViewport();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await page.screenshot({ path: `artifacts/${name}.png` });
    const image = await canvas.screenshot();
    if (touch) await button("Vorheriger Layer").tap();
    else await button("Vorheriger Layer").click();
    await expect(page.getByRole("slider")).toHaveValue("10");
    expect((await canvas.screenshot()).equals(image)).toBe(false);
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("slider")).toHaveValue("9");
    await button("Draufsicht").click();
    await expect(button("Draufsicht")).toHaveAttribute("aria-pressed", "true");
    await button("Einpassen").click();
    await button("Vergrößern").click();
    await button("Verkleinern").click();
    expect(errors).toEqual([]);
    await page.close();
  });
