import { expect, test } from "@playwright/test";

async function importOne(page: import("@playwright/test").Page, name: string, id: string) {
  await page.getByRole("button", { name: "Projekte", exact: true }).click();
  await page.getByText("Import", { exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: `${name}.plancraft.json`,
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({
      format: "plancraft", version: 1, name, built: [],
      blocks: [{ id, x: 0, y: 0, z: 0, states: {} }],
    })),
  });
  await page.getByRole("button", { name: "Als neues Projekt importieren", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Projekte", exact: true })).toHaveCount(0);
  await expect(page.getByLabel("3D-Bauplan")).toHaveAttribute("data-ready", "true");
}

async function foregroundPixels(page: import("@playwright/test").Page) {
  const canvas = page.getByLabel("3D-Bauplan");
  const png = await canvas.screenshot({ animations: "disabled" });
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let colored = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
      if (Math.max(r, g, b) - Math.min(r, g, b) > 65) colored++;
    }
    return colored;
  }, png.toString("base64"));
}

test("flowers and standing/wall torches occupy small WebGL silhouettes", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 700 });
  await page.goto("/");
  const camera = page.getByLabel("Kamerawinkel");
  await importOne(page, "Decor flower", "minecraft:oxeye_daisy");
  await camera.selectOption("iso");
  for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Vergrößern", exact: true }).click();
  await page.screenshot({ path: "artifacts/decor-flower.png", animations: "disabled" });
  const flower = await foregroundPixels(page);
  expect(flower).toBeGreaterThan(0);
  expect(flower).toBeLessThan(20000);

  await importOne(page, "Decor torches", "minecraft:torch");
  const torch = await foregroundPixels(page);
  expect(torch).toBeGreaterThan(0);
  expect(torch).toBeLessThan(10000);
});
