import { test, expect } from "@playwright/test";

test("recalls independent perspective and flat camera slots after reload without changing the guide layer", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const angle = page.getByLabel("Kamerawinkel");
  const slots = () => angle.selectOption("bookmarks");
  const status = page.getByRole("status", { name: "Speicherstatus" });
  await expect(angle.locator('[value="bookmarks"]')).toHaveCount(1, {
    timeout: 1500,
  });
  await angle.selectOption("perspective");
  await btn("Vergrößern").click();
  const canvas = page.locator("main canvas");
  const box = (await canvas.boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 95, y + 31, { steps: 5 });
  await page.mouse.up();
  const frame = () =>
    page.screenshot({
      clip: { x: x - 95, y: y - 90, width: 190, height: 180 },
      animations: "disabled",
    });
  const before = await frame();
  await slots();
  await btn("Position 1 speichern").click();
  await expect(status).toHaveText("Gespeichert");
  await btn("Draufsicht").click();
  await slots();
  await btn("Position 2 speichern").click();
  await expect(status).toHaveText("Gespeichert");
  await page.reload();
  await slots();
  await btn("Position 1 laden").click();
  await expect(angle).toHaveValue("perspective");
  await expect.poll(async () => before.equals(await frame())).toBe(true);
  await btn("Bauen").click();
  await btn("Nächster Layer").click();
  await slots();
  await btn("Position 2 laden").click();
  await expect(angle).toHaveValue("top");
  await expect(page.getByRole("slider")).toHaveValue("1");
  await expect(btn("2D-Raster")).toHaveAttribute("aria-pressed", "true");
  await slots();
  await btn("Position 1 ersetzen").click();
  await btn("Abbrechen").click();
  await btn("Position 1 laden").click();
  await expect(angle).toHaveValue("perspective");
});
test("north needle turns with each view and points straight up on the raster", async ({
  page,
}) => {
  await page.goto("/");
  const angle = page.getByLabel("Kamerawinkel");
  const arrow = page.getByTestId("north");
  await expect(arrow).toBeVisible({ timeout: 1500 });
  for (const [side, h, v] of [
    ["south", 0, -1],
    ["east", 1, 0],
    ["north", 0, 1],
    ["west", -1, 0],
    ["top", 0, -1],
  ] as const) {
    await angle.selectOption(side);
    const dir = await arrow.evaluate((e) => {
      const m = new DOMMatrix(getComputedStyle(e).transform);
      return [-m.c, -m.d];
    });
    expect(dir[0]).toBeCloseTo(h);
    expect(dir[1]).toBeCloseTo(v);
  }
});

test("keeps slot actions together on small phones and saves replacements only in the original draft", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const angle = page.getByLabel("Kamerawinkel");
  const slots = () => angle.selectOption("bookmarks");
  const status = page.getByRole("status", { name: "Speicherstatus" });
  await slots();
  await btn("Position 3 speichern").click();
  await expect(status).toHaveText("Gespeichert");
  await angle.selectOption("iso");
  await slots();
  const replace = btn("Position 3 ersetzen");
  await expect(replace).toBeVisible();
  expect((await replace.boundingBox())!.y).toBe(
    (await btn("Position 3 laden").boundingBox())!.y,
  );
  await replace.click();
  await btn("Ersetzen").click();
  await expect(status).toHaveText("Gespeichert");
  await btn("Projekte").click();
  await page.locator("dialog .project-secondary > summary").click();
  await btn("Duplizieren").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await slots();
  await expect(btn("Position 3 speichern")).toBeVisible();
  await btn("Schließen").click();
  await btn("Projekte").click();
  await btn("Waldhütte").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await slots();
  await btn("Position 3 laden").click();
  await expect(angle).toHaveValue("iso");
});
