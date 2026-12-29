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
      await btn("Vorschau darunter").tap();
      await btn("Vorschau darüber").tap();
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

test("shopping marks persist per layer without building and export partial totals", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const mark = page.getByRole("checkbox", {
    name: "Oak Planks eingepackt",
    exact: true,
  });
  await btn("Bauen").click();
  await expect(mark).toBeVisible();
  await mark.click();
  await expect(mark).toBeChecked();
  await expect(page.getByTestId("progress")).toContainText("0 /");
  await expect(page.getByRole("status", { name: "Speicherstatus" })).toHaveText(
    "Gespeichert",
  );
  await page.reload();
  await btn("Bauen").click();
  await expect(mark).toBeChecked();
  await btn("Bauwerk").click();
  await expect(mark).toHaveAttribute("aria-checked", "mixed");
  await expect(page.locator(".inventory")).toContainText(
    "63 dabei · 28 fehlen",
  );
  const file = page.waitForEvent("download");
  await btn("CSV exportieren").click();
  const { readFile } = await import("node:fs/promises");
  expect(await readFile(await (await file).path(), "utf8")).toContain(
    "minecraft:oak_planks,91,0,91,64,63,28",
  );
  await mark.click();
  await expect(mark).toBeChecked();
  await mark.click();
  await expect(mark).not.toBeChecked();
});

test("material focus changes the rendered layer and clears independently of the drawer", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Bauen").click();
  const focus = btn("Oak Planks hervorheben");
  await expect(focus).toBeVisible();
  const box = (await page.locator("canvas").boundingBox())!;
  const frame = () =>
    page.screenshot({
      clip: {
        x: box.x + box.width / 2 - 85,
        y: box.y + box.height / 2 - 85,
        width: 170,
        height: 170,
      },
      animations: "disabled",
    });
  const before = await frame();
  await focus.click();
  await expect(focus).toHaveAttribute("aria-pressed", "true");
  await expect.poll(async () => before.equals(await frame())).toBe(false);
  await btn("Hervorhebung aufheben").click();
  await expect.poll(async () => before.equals(await frame())).toBe(true);
  await focus.click();
  await page
    .locator(".inventory")
    .getByRole("button", { name: "Schließen" })
    .click();
  await btn("Hervorhebung aufheben").click();
  await expect(btn("Hervorhebung aufheben")).toHaveCount(0);
});

test("ghost layers render independently and never change quantities or progress", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Bauen").click();
  await btn("Nächster Layer").click();
  const below = btn("Vorschau darunter"),
    above = btn("Vorschau darüber");
  await expect(below).toBeVisible({ timeout: 1500 });
  const materials = page.locator(".inventory .list"),
    inventory = await materials.innerText();
  const box = (await page.locator("canvas").boundingBox())!;
  const frame = () =>
    page.screenshot({
      clip: {
        x: box.x + box.width / 2 - 210,
        y: box.y + box.height / 2 - 130,
        width: 420,
        height: 280,
      },
      animations: "disabled",
    });
  const none = await frame();
  await below.click();
  const lower = await frame();
  await above.click();
  const both = await frame();
  await below.click();
  const upper = await frame();
  expect(
    new Set([none, lower, both, upper].map((x) => x.toString("base64"))).size,
  ).toBe(4);
  await above.click();
  expect((await frame()).equals(none)).toBe(true);
  expect(await materials.innerText()).toBe(inventory);
  await expect(page.getByTestId("progress")).toContainText("0 /");
  await btn("Gesamt").click();
  await above.click();
  await expect(btn("Einzeln")).toHaveAttribute("aria-pressed", "true");
  await expect(below).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("slider")).toHaveValue("1");
});

test("small phones keep guide controls separate with material focus", async ({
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
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [375, 667],
    [667, 375],
    [390, 844],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    const errors = await page
      .locator(".views,.guidebar,nav,.dock")
      .evaluateAll((els) => {
        const boxes = els.map((e) => e.getBoundingClientRect());
        const errors: string[] = [];
        for (const [i, a] of boxes.entries()) {
          if (
            a.top <
              document.querySelector("header")!.getBoundingClientRect()
                .bottom ||
            a.left < 0 ||
            a.right > innerWidth ||
            a.bottom > innerHeight
          )
            errors.push(els[i].className + " outside");
          for (const [j, b] of boxes.entries())
            if (
              j > i &&
              a.left < b.right &&
              a.right > b.left &&
              a.top < b.bottom &&
              a.bottom > b.top
            )
              errors.push(`${els[i].className} and ${els[j].className}`);
        }
        return errors;
      });
    expect(errors, `${width}×${height}`).toEqual([]);
  }
});
