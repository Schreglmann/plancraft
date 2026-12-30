import { test, expect } from "@playwright/test";
import { once } from "node:events";
import { app } from "../src/server/app";
import { loadVanillaDefaults } from "../src/server/vanillaTextures";

// Synthetic tile for normal CI. The separately configured full archive exercises
// the same production endpoint with Mojang's PNGs instead of this one tile.
const tile = async (page: import("@playwright/test").Page, color: string) =>
  page.evaluate((color) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 16;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 16, 16);
    return canvas.toDataURL("image/png").split(",")[1];
  }, color);

test("server textures load without input, stay offline and remain below local overrides", async ({
  page,
  context,
}) => {
  const png = await tile(page, "#ef0978");
  const override = await tile(page, "#1cfc3c");
  const body = JSON.stringify({
    version: 1,
    textures: [["minecraft:oak_planks", png]],
  });
  const { server, close } = app(":memory:", "a".repeat(64), false, body);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw Error("No port");
  const url = `http://127.0.0.1:${address.port}`;
  try {
    const response = await fetch(url + "/api/textures/defaults");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.text()).toBe(body);
    expect((await fetch(url + "/minecraft-client.jar")).status).toBe(404);
    expect(
      (await fetch(url + "/api/textures/defaults", { method: "POST" })).status,
    ).toBe(405);
    await page.goto(url);
    const canvas = page.getByLabel("3D-Bauplan");
    await expect(canvas).toHaveAttribute("data-server-textures", "1");
    await expect(canvas).toHaveAttribute("data-local-textures", "0");
    const snap = () => canvas.screenshot({ animations: "disabled" });
    const serverImage = await snap();
    await page.getByLabel("Kamerawinkel").selectOption("textures");
    const dialog = page.getByRole("dialog", { name: "Lokale Blocktexturen" });
    await dialog.getByLabel("Block").selectOption("minecraft:oak_planks");
    await dialog
      .getByLabel("PNG-Datei")
      .setInputFiles({
        name: "local.png",
        mimeType: "image/png",
        buffer: Buffer.from(override, "base64"),
      });
    await expect(dialog.getByRole("status")).toHaveText("Lokale PNG aktiv");
    await dialog
      .getByRole("button", { name: "Schließen", exact: true })
      .click();
    expect((await snap()).equals(serverImage)).toBe(false);
    await page.getByLabel("Kamerawinkel").selectOption("textures");
    await dialog.getByLabel("Block").selectOption("minecraft:oak_planks");
    await dialog
      .getByRole("button", { name: "Standardtextur wiederherstellen" })
      .click();
    await expect(dialog.getByRole("status")).toHaveText("Servertextur aktiv");
    await dialog
      .getByRole("button", { name: "Schließen", exact: true })
      .click();
    expect((await snap()).equals(serverImage)).toBe(true);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    await expect(canvas).toHaveAttribute("data-server-textures", "1");
    expect((await snap()).equals(serverImage)).toBe(true);
  } finally {
    await context.setOffline(false);
    await close();
  }
});

test("official server payload draws 33 original textures immediately", async ({
  page,
}) => {
  const archive = process.env.PLANCRAFT_CLIENT_JAR;
  test.skip(!archive, "local official archive not configured");
  const body = await loadVanillaDefaults(archive!);
  const { server, close } = app(":memory:", "a".repeat(64), false, body);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw Error("No port");
  try {
    await page.goto(`http://127.0.0.1:${address.port}/`);
    await expect(page.getByLabel("3D-Bauplan")).toHaveAttribute(
      "data-server-textures",
      "33",
    );
    await expect(page.getByLabel("3D-Bauplan")).toHaveAttribute(
      "data-local-textures",
      "0",
    );
  } finally {
    await close();
  }
});
