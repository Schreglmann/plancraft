import { expect, test } from "@playwright/test";

test("imports a local material texture, restores it after reload and removes it without a network upload", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") writes.push(request.method());
  });
  await page.goto("/");
  const png = async (side: number) =>
    Buffer.from(
      await page.evaluate((side) => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = side;
        const context = canvas.getContext("2d")!;
        context.fillStyle = "#d600e4";
        context.fillRect(0, 0, side, side);
        return canvas.toDataURL("image/png").split(",")[1];
      }, side),
      "base64",
    );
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
    buffer: await png(8),
  });
  await expect(dialog.getByRole("alert")).toContainText("PNG");
  await choose.setInputFiles({
    name: "spruce_planks.png",
    mimeType: "image/png",
    buffer: await png(16),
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
