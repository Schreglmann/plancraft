import { test, expect } from "@playwright/test";
for (const [width, height] of [
  [1440, 920],
  [390, 844],
  [844, 390],
])
  test.describe(`${width}`, () => {
    test.use({ hasTouch: true, viewport: { width, height } });
    test("survival guide", async ({ page }) => {
      await page.goto("/");
      const btn = (name: string) =>
        page.getByRole("button", { name, exact: true });
      await expect(btn("Bauen")).toBeVisible({ timeout: 2000 });
      await btn("Bauen").tap();
      await expect(page.getByRole("slider")).toHaveValue("0");
      await btn("2D-Raster").tap();
      await page.locator("canvas").tap();
      await expect(page.getByTestId("selection")).toContainText("Oak Planks");
      await btn("Als gebaut markieren").tap();
      await expect(page.getByTestId("progress")).toContainText("1 /");
      await btn("Auswahl aufheben").tap();
      await btn("Layer abschließen").tap();
      await expect(btn("Layer öffnen")).toBeVisible();
      await btn("Nächster Layer").tap();
      await btn("Gebautes ausblenden").tap();
      await btn("Nachbarlayer").tap();
      await page.screenshot({ path: `artifacts/Guide-${width}.png` });
      if (width < 960) await btn("Details").tap();
      await expect(
        page.getByRole("heading", { name: "Materialien" }),
      ).toBeVisible();
      const download = page.waitForEvent("download");
      await btn("CSV exportieren").tap();
      expect((await download).suggestedFilename()).toContain(".csv");
      await expect(
        page.getByRole("status", { name: "Speicherstatus" }),
      ).toHaveText("Gespeichert");
      await page.reload();
      await btn("Bauen").tap();
      await expect(btn("Layer öffnen")).toBeVisible();
      await btn("Layer öffnen").tap();
      await expect(page.getByTestId("progress")).toContainText("0 /");
    });
  });

test("first changed frame cannot report a previous save", async ({ page }) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Bauen").click();
  await btn("Layer abschließen").click();
  await expect(page.getByRole("status", { name: "Speicherstatus" })).toHaveText(
    "Gespeichert",
  );
  const first = await page.getByTestId("progress").evaluate(
    (el) =>
      new Promise((resolve) => {
        const obs = new MutationObserver(() => {
          obs.disconnect();
          resolve(
            document.querySelector('[aria-label="Speicherstatus"]')
              ?.textContent,
          );
        });
        obs.observe(el, {
          subtree: true,
          childList: true,
          characterData: true,
        });
        document
          .querySelector<HTMLButtonElement>('[aria-label="Layer öffnen"]')!
          .click();
      }),
  );
  expect(first).toBe("Speichert …");
});
