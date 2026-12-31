import { expect, test } from "@playwright/test";
import { once } from "node:events";
import { gzipSync } from "node:zlib";
import { app } from "../src/server/app";
import { loadVanillaModelCatalog } from "../src/server/vanillaModelCatalog";
import { readVerifiedVanillaClient } from "../src/server/vanillaTextures";
import { vanillaTextureAssets } from "../src/server/vanillaTextureAssets";

test("the real archive supplies the same original furnace texture to plan and terrain, including offline", async ({
  page,
  context,
}, testInfo) => {
  const path = process.env.PLANCRAFT_CLIENT_JAR;
  test.skip(!path, "local official archive not configured");
  const archive = await readVerifiedVanillaClient(path!);
  const catalogue = await loadVanillaModelCatalog(archive);
  const assets = vanillaTextureAssets(archive);
  const { server, close } = app(
    ":memory:",
    true,
    undefined,
    false,
    JSON.stringify({
      version: 1,
      blockstates: [...catalogue.blockstates],
      models: [...catalogue.models],
    }),
    assets,
  );
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw Error("No port");
  const origin = `http://127.0.0.1:${address.port}`;
  const texturePath = "/api/textures/vanilla/26.4.1/block/furnace_top.png";
  const response = await fetch(origin + texturePath);
  expect(response.status).toBe(200);
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(
    new Uint8Array(assets.get("minecraft:block/furnace_top")!),
  );

  const raw = Buffer.alloc(20 + 6 * 3 * 4 + 16);
  raw.set([1, 1, 6]);
  raw.write("position", 8);
  raw[17] = 33;
  [6, 70, 6, 6, 70, 14, 14, 70, 6, 14, 70, 14, 14, 70, 6, 6, 70, 14].forEach(
    (value, i) => raw.writeFloatLE(value, 20 + i * 4),
  );
  raw.writeInt32LE(6, 100);
  raw.writeInt32LE(-1, 104);
  let requests = 0;
  await page.route("**/api/terrain/decorations/world", (route) =>
    route.fulfill({
      json: {
        styles: ["stone"],
        slots: [null],
        assetKeys: ["minecraft:block/furnace_top"],
      },
    }),
  );
  await page.route("**/api/terrain/world/0/0", (route) => {
    requests++;
    return route.fulfill({
      contentType: "application/gzip",
      body: gzipSync(raw),
    });
  });
  let pngRequests = 0;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(`**${texturePath}`, async (route) => {
    pngRequests++;
    await gate;
    await route.continue();
  });
  try {
    await page.goto(origin);
    const btn = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const canvas = page.getByLabel("3D-Bauplan");
    await btn("Projekte").click();
    await page.getByText("Import", { exact: true }).click();
    await page.locator("input[type=file]").setInputFiles({
      name: "Ofen.plancraft.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          format: "plancraft",
          version: 1,
          name: "Ofen",
          origin: { x: 8, y: 70, z: 8 },
          built: [],
          blocks: [
            {
              x: 0,
              y: 0,
              z: 0,
              id: "minecraft:furnace",
              states: { facing: "north" },
            },
          ],
        }),
      ),
    });
    await btn("Als neues Projekt importieren").click();
    await expect(canvas).toHaveAttribute("data-original-plan-models", "1");
    await btn("Draufsicht").click();
    await expect.poll(() => pngRequests).toBe(1);
    const before = await canvas.screenshot({ animations: "disabled" });
    release();
    await expect(canvas).toHaveAttribute("data-original-plan-textures", "3");
    const after = await canvas.screenshot({
      animations: "disabled",
      path: testInfo.outputPath("original-plan.png"),
    });
    expect(after.equals(before)).toBe(false);
    await btn("BlueMap").click();
    await page.getByLabel("X", { exact: true }).fill("10");
    await page.getByLabel("Z", { exact: true }).fill("10");
    await page.getByLabel("Radius").fill("4");
    await page.getByLabel("Plan an diese Koordinaten verschieben").uncheck();
    await btn("Bereich laden").click();
    await expect(page.getByTestId("tile-info")).toContainText("1 / 1");
    await btn("Karte schließen").click();
    await expect(canvas).toHaveAttribute("data-original-terrain-textures", "1");
    expect(pngRequests).toBe(1);
    await canvas.screenshot({
      animations: "disabled",
      path: testInfo.outputPath("original-plan-and-terrain.png"),
    });
    await expect(
      page.getByRole("status", { name: "Speicherstatus" }),
    ).toHaveText("Gespeichert");
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    await expect(canvas).toHaveAttribute("data-original-plan-textures", "3");
    await expect(canvas).toHaveAttribute("data-original-terrain-textures", "1");
    expect(requests).toBe(1);
  } finally {
    release();
    await context.setOffline(false);
    await close();
  }
});
