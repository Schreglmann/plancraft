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

test("Bis Layer keeps lower blocks in the view but lists only the selected layer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Projekte").click();
  await page.getByText("Import", { exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "Materialebenen.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "plancraft",
        version: 1,
        name: "Materialebenen",
        built: [],
        blocks: [
          { x: 0, y: 0, z: 0, id: "minecraft:cobblestone", states: {} },
          { x: 1, y: 1, z: 0, id: "minecraft:bricks", states: {} },
          { x: 2, y: 1, z: 0, id: "minecraft:bricks", states: {} },
          { x: 3, y: 2, z: 0, id: "minecraft:oak_planks", states: {} },
        ],
      }),
    ),
  });
  await btn("Als neues Projekt importieren").click();
  await expect(
    page.getByRole("heading", { name: "Projekte", exact: true }),
  ).toHaveCount(0);
  const list = page.locator("aside .list");
  const scene = page.locator('canvas[aria-label="3D-Bauplan"]');
  await expect(
    page.getByRole("heading", { name: "Sichtbare Blocks 4" }),
  ).toBeVisible();
  await btn("Vorheriger Layer").click();
  await btn("Bis Layer").click();
  await expect(list.locator(".item")).toHaveText(["Bricks2"]);
  await expect(
    page.getByRole("heading", { name: "Blocks im Layer 2" }),
  ).toBeVisible();
  await page.screenshot({
    path: "artifacts/Plancraft-Bis-Layer-Material.png",
    animations: "disabled",
  });
  const cumulative = await scene.screenshot({ animations: "disabled" });
  await btn("Einzeln").click();
  await expect(list.locator(".item")).toHaveText(["Bricks2"]);
  await expect
    .poll(async () =>
      (await scene.screenshot({ animations: "disabled" })).equals(cumulative),
    )
    .toBe(false);
  await btn("Bis Layer").click();
  await btn("Vorheriger Layer").click();
  await expect(list.locator(".item")).toHaveText(["Cobblestone1"]);
  await btn("Gesamt").click();
  await expect(
    page.getByRole("heading", { name: "Sichtbare Blocks 4" }),
  ).toBeVisible();
});
