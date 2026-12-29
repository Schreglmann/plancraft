import { expect, test, type Page } from "@playwright/test";

const png = async (page: Page, side: number, color = "#d600e4") =>
  Buffer.from(
    await page.evaluate(
      ({ side, color }) => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = side;
        const context = canvas.getContext("2d")!;
        context.fillStyle = color;
        context.fillRect(0, 0, side, side);
        return canvas.toDataURL("image/png").split(",")[1];
      },
      { side, color },
    ),
    "base64",
  );

test("imports a local material texture, restores it after reload and removes it without a network upload", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") writes.push(request.method());
  });
  await page.goto("/");
  const camera = page.getByLabel("Kamerawinkel");
  const scene = page.locator("canvas[aria-label='3D-Bauplan']");
  const dialog = page.getByRole("dialog", { name: "Lokale Blocktexturen" });
  const choose = dialog.getByLabel("PNG-Datei");
  const snapshot = () => scene.screenshot({ animations: "disabled" });
  await expect(scene).toHaveAttribute("data-ready", "true");
  const before = await snapshot();
  await camera.selectOption("textures", { timeout: 1800 });
  await dialog.getByLabel("Block").selectOption("minecraft:spruce_planks");
  await choose.setInputFiles({
    name: "invalid.png",
    mimeType: "image/png",
    buffer: await png(page, 8),
  });
  await expect(dialog.getByRole("alert")).toContainText("PNG");
  await choose.setInputFiles({
    name: "spruce_planks.png",
    mimeType: "image/png",
    buffer: await png(page, 16),
  });
  await expect(choose).toBeEnabled();
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await expect(dialog.getByRole("status")).toContainText("Lokale PNG aktiv");
  await page.screenshot({
    path: "artifacts/Plancraft-Textur-Testdatei.png",
    animations: "disabled",
  });
  await dialog.getByRole("button", { name: "Schließen", exact: true }).click();
  const custom = await snapshot();
  expect(custom.equals(before)).toBe(false);
  await page.reload();
  await expect(scene).toHaveAttribute("data-local-textures", "1");
  expect((await snapshot()).equals(custom)).toBe(true);
  await camera.selectOption("textures");
  await dialog.getByLabel("Block").selectOption("minecraft:spruce_planks");
  await choose.setInputFiles({
    name: "ungueltig.png",
    mimeType: "image/png",
    buffer: Buffer.from("not a PNG"),
  });
  await expect(dialog.getByRole("alert")).toContainText("PNG");
  await expect(dialog.getByRole("status")).toContainText("Lokale PNG aktiv");
  await dialog
    .getByRole("button", { name: "Standardtextur wiederherstellen" })
    .click();
  await expect(dialog.getByRole("status")).toContainText(
    "Standardtextur aktiv",
  );
  await dialog.getByRole("button", { name: "Schließen", exact: true }).click();
  expect((await snapshot()).equals(before)).toBe(true);
  await page.reload();
  await expect(scene).toHaveAttribute("data-local-textures", "0");
  expect(writes).toEqual([]);
});
test("maps the two local log textures to the faces selected by the block axis", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 700 });
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Projekte").click();
  await page.locator("input[type=file]").setInputFiles({
    name: "Eichenstamm.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "plancraft",
        version: 1,
        name: "Eichenstamm",
        blocks: [
          { id: "minecraft:oak_log", x: 0, y: 0, z: 0, states: { axis: "x" } },
        ],
        built: [],
      }),
    ),
  });
  await btn("Als neues Projekt importieren").click();
  const camera = page.getByLabel("Kamerawinkel");
  const scene = page.locator("canvas[aria-label='3D-Bauplan']");
  await expect(scene).toHaveAttribute("data-ready", "true");
  const snap = async (view: string) => {
    await camera.selectOption(view);
    return scene.screenshot({ animations: "disabled" });
  };
  const originalTop = await snap("top"),
    originalEnd = await snap("east");
  const dialog = page.getByRole("dialog", { name: "Lokale Blocktexturen" });
  async function upload(face: string, color: string) {
    await camera.selectOption("textures");
    await dialog.getByLabel("Block").selectOption("minecraft:oak_log");
    await dialog.getByLabel("Fläche").selectOption(face);
    await dialog.getByLabel("PNG-Datei").setInputFiles({
      name: "own.png",
      mimeType: "image/png",
      buffer: await png(page, 16, color),
    });
    await expect(dialog.getByRole("status")).toContainText("Lokale PNG aktiv");
    await dialog
      .getByRole("button", { name: "Schließen", exact: true })
      .click();
  }
  await upload("end", "#e8002d");
  const localEnd = await snap("east");
  expect(localEnd.equals(originalEnd)).toBe(false);
  expect((await snap("top")).equals(originalTop)).toBe(true);
  await upload("side", "#06ec2e");
  expect((await snap("top")).equals(originalTop)).toBe(false);
  expect((await snap("east")).equals(localEnd)).toBe(true);
  await page.reload();
  await expect(scene).toHaveAttribute("data-local-textures", "2");
  expect((await snap("east")).equals(localEnd)).toBe(true);
  await btn("Editor").click();
  await btn("Platzieren").click();
  await scene.click();
  await expect(page.getByTestId("selection")).toContainText(
    /Oak Planks · 1 \/ 0 \/ 0/,
  );
});
