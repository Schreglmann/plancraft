import { expect, test } from "@playwright/test";

test("built-in grass shows a green top and a dirt side in the rendered plan", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 700 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const camera = page.getByLabel("Kamerawinkel");
  const canvas = page.getByLabel("3D-Bauplan");
  await expect(canvas).toHaveAttribute("data-ready", "true");
  await camera.selectOption("iso");
  await page.screenshot({
    path: "artifacts/Plancraft-Blocktexturen.png",
    animations: "disabled",
  });

  await button("Projekte").click();
  await page.getByText("Import", { exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "Grass.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "plancraft",
        version: 1,
        name: "Grass",
        built: [],
        blocks: [{ id: "minecraft:grass_block", x: 0, y: 0, z: 0, states: {} }],
      }),
    ),
  });
  await button("Als neues Projekt importieren").click();
  await expect(
    page.getByRole("heading", { name: "Projekte", exact: true }),
  ).toHaveCount(0);
  await expect(canvas).toHaveAttribute("data-ready", "true");
  // Enlarge the single block, then measure colored pixels in the actual WebGL screenshot.
  const count = async (view: string) => {
    await camera.selectOption(view);
    for (let i = 0; i < 4; i++) await button("Vergrößern").click();
    const png = await canvas.screenshot({ animations: "disabled" });
    return page.evaluate(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const c = document.createElement("canvas");
      c.width = image.width;
      c.height = image.height;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(image, 0, 0);
      const pixels = ctx.getImageData(0, 0, c.width, c.height).data;
      let grass = 0,
        dirt = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
        if (g > r + 15 && r > b + 15) grass++;
        if (r > g + 20 && g > b + 15) dirt++;
      }
      return { grass, dirt };
    }, png.toString("base64"));
  };
  const top = await count("top");
  const side = await count("south");
  expect(top.grass).toBeGreaterThan(100);
  expect(top.dirt).toBe(0);
  expect(side.grass).toBeGreaterThan(20);
  expect(side.dirt).toBeGreaterThan(side.grass * 2);
});
