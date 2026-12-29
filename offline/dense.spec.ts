import { test, expect } from "@playwright/test";
test("50k placements keep full counts, skip fully enclosed instances, reopen cuts and preserve picking", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const proto = WebGL2RenderingContext.prototype;
    const original = proto.drawElementsInstanced;
    proto.drawElementsInstanced = function (...args) {
      if (this.canvas instanceof HTMLCanvasElement)
        this.canvas.dataset.lastInstances = String(args[4]);
      return original.apply(this, args);
    };
  });
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const blocks = Array.from({ length: 50000 }, (_, i) => ({
    x: (i % 50) - 25,
    y: Math.floor(i / 2500) - 8,
    z: (Math.floor(i / 50) % 50) - 25,
    id: "minecraft:stone",
    states: {},
  }));
  await btn("Projekte").click();
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "last.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          version: 1,
          format: "plancraft",
          name: "Lastprobe",
          blocks,
          built: [],
        }),
      ),
    });
  await btn("Als neues Projekt importieren").click();
  const canvas = page.locator("main canvas");
  await expect(
    page.getByRole("heading", { name: "Lastprobe", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".stats")).toContainText("50.000");
  await expect(canvas).toHaveAttribute(
    "data-last-instances",
    String(50000 - 48 * 48 * 18),
    { timeout: 2200 },
  );
  await btn("Vorheriger Layer").click();
  await expect(canvas).toHaveAttribute(
    "data-last-instances",
    String(47500 - 48 * 48 * 17),
  );
  await btn("Einzeln").click();
  await expect(canvas).toHaveAttribute("data-last-instances", "2500");
  await btn("Bauen").click();
  await btn("2D-Raster").click();
  await canvas.click();
  await expect(page.getByTestId("selection")).toContainText("Stone");
  await expect(page.getByTestId("progress")).toContainText("0 /");
});
