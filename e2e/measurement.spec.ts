import { test, expect } from "@playwright/test";

test("measures occupied 3D points and empty 2D cells without editing the plan", async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const canvas = page.locator("main canvas");
  const result = page.getByRole("status", { name: "Messung" });
  await btn("Projekte").click();
  await page.getByText("Import", { exact: true }).click();
  const blocks = [
    [-3, 0, 0],
    [3, 2, 0],
  ].map(([x, y, z]) => ({ x, y, z, id: "minecraft:stone", states: {} }));
  await page.locator("input[type=file]").setInputFiles({
    name: "Messprobe.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "plancraft",
        version: 1,
        name: "Messprobe",
        blocks,
        built: [],
      }),
    ),
  });
  await btn("Als neues Projekt importieren").click();
  await btn("Editor").click();
  await page
    .getByRole("combobox", { name: "Kamerawinkel" })
    .selectOption("south");
  await btn("Messen").click();
  await expect(result).toHaveText("Startpunkt wählen.");
  const box = (await canvas.boundingBox())!;
  const cell = box.width / (2 * 15.8 * 0.35);
  const clickAt = (x: number, y: number) =>
    canvas.click({
      position: { x: box.width / 2 + x * cell, y: box.height / 2 + y * cell },
    });
  await clickAt(-3, 1);
  await expect(result).toContainText("A: -3 / 0 / 0");
  await clickAt(3, -1);
  await expect(result).toContainText("6,32 Blocks");
  await expect(result).toContainText("ΔX +6 · ΔY +2 · ΔZ 0");
  await btn("Einzeln").click();
  await expect(result).toContainText("6,32 Blocks");
  await expect(result).toContainText(
    "Messpunkt außerhalb der aktuellen Ebene/des Schnitts.",
  );
  await btn("Gesamt").click();
  await expect(result).toContainText("6,32 Blocks");
  await expect(result).not.toContainText(
    "Messpunkt außerhalb der aktuellen Ebene/des Schnitts.",
  );
  await expect(btn("Rückgängig")).toBeDisabled();
  await page.screenshot({
    path: "artifacts/Messen-3D.png",
    animations: "disabled",
  });
  await page.keyboard.press("Escape");
  await expect(result).toHaveText("Startpunkt wählen.");
  await btn("Einzeln").click();
  await btn("Draufsicht").click();
  await clickAt(0, 0);
  await expect(result).toContainText("A: 0 / 2 / 0");
  await clickAt(3, 4);
  await expect(result).toContainText("5 Blocks");
  await expect(result).toContainText("ΔX +3 · ΔY 0 · ΔZ +4");
  await page.screenshot({
    path: "artifacts/Messen-2D.png",
    animations: "disabled",
  });
  await clickAt(1, 0);
  await expect(result).toContainText("A: 1 / 2 / 0");
  await expect(result).not.toContainText("Blocks");
  await btn("Auswählen").click();
  await expect(result).toHaveCount(0);
  await expect(btn("Rückgängig")).toBeDisabled();
});

test.describe("phone touch", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("snaps two taps to the active raster, then resets from the touch toolbar", async ({
    page,
  }) => {
    await page.goto("/");
    const btn = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await btn("Editor").tap();
    await btn("Einzeln").tap();
    await btn("Draufsicht").tap();
    await btn("Messen").tap();
    const canvas = page.locator("main canvas");
    const box = (await canvas.boundingBox())!;
    await canvas.tap();
    await canvas.tap({
      position: { x: box.width / 2 + 37, y: box.height / 2 + 49 },
    });
    const result = page.getByRole("status", { name: "Messung" });
    await expect(result).toContainText("5 Blocks");
    await expect(result).toContainText("ΔX +3 · ΔY 0 · ΔZ +4");
    await page.screenshot({
      path: "artifacts/Messen-iPhone.png",
      animations: "disabled",
    });
    await btn("Messung zurücksetzen").tap();
    await expect(result).toHaveText("Startpunkt wählen.");
  });
});
