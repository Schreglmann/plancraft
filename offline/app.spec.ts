import { test as it, expect } from "@playwright/test";
import { Uint8ArrayReader, Uint8ArrayWriter, ZipWriter } from "@zip.js/zip.js";
import { once } from "node:events";
import { gzipSync } from "node:zlib";
import { app } from "../src/server/app";
it("serves the shared project API without a key, without exposing files", async ({
  page,
}) => {
  const { server, close } = app(":memory:");
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error("port");
  const url = "http://127.0.0.1:" + addr.port;
  try {
    await page.goto(url);
    await expect(page.locator("canvas")).toHaveAttribute("data-ready", "true");
    await page.getByRole("button", { name: "Projekte", exact: true }).click();
    await expect(
      page.getByRole("status", { name: "Offline-Start" }),
    ).toHaveText("Offline-Start bereit");
    await page.locator("input[type=file]").setInputFiles({
      name: "lokal.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          version: 1,
          format: "plancraft",
          name: "Probe",
          built: [],
          blocks: [{ x: 1, y: 0, z: 0, id: "minecraft:stone", states: {} }],
        }),
      ),
    });
    await expect(page.locator("article")).toContainText("1 Blocks");
    const html = await fetch(url + "/");
    expect(html.status).toBe(200);
    expect(await html.text()).toContain("Plancraft");
    const sw = await fetch(url + "/sw.js");
    expect(sw.headers.get("content-type")).toContain("javascript");
    expect(sw.headers.get("cache-control")).toBe("no-store");
    expect((await fetch(url + "/")).headers.get("cache-control")).toBe(
      "no-store",
    );
    for (const path of [
      "/data/plancraft.sqlite",
      "/api/terrain/world/0/0",
      "/src/main.tsx",
      "/.env",
      "/assets/..%2findex.html",
    ])
      expect((await fetch(url + path)).status).toBe(404);
    const response = await fetch(url + "/api/projects");
    expect(response.status).toBe(200);
    expect(response.headers.get("X-Plancraft-BlueMap")).toBe("1");
    expect(await response.json()).toEqual([]);
  } finally {
    await close();
  }
});

it("auto-loads a synced BlueMap area once per device without moving its plan", async ({ browser }) => {
  const { server, close } = app(":memory:");
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error("port");
  const origin = `http://127.0.0.1:${addr.port}`;
  const raw = Buffer.alloc(20 + 9 * 4);
  raw.set([1, 1, 3]);
  raw.write("position", 8);
  raw[17] = 33;
  [0, 100, 0, 0, 100, 32, 32, 100, 32].forEach((value, i) =>
    raw.writeFloatLE(value, 20 + i * 4),
  );
  const project = {
    format: "plancraft", version: 1, name: "Marked production",
    origin: { x: -40, y: 70, z: 0 }, blueMap: { map: "world_the_nether", radius: 0 },
    blocks: [{ x: 1, y: 0, z: 1, id: "minecraft:stone", states: {} }], built: [],
  };
  try {
    const saved = await fetch(origin + "/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(project),
    });
    expect(saved.status).toBe(201);
    const { id } = await saved.json();
    for (const device of [{}, { hasTouch: true, viewport: { width: 390, height: 844 } }]) {
      const page = await browser.newPage(device);
      try {
        const urls: string[] = [];
        await page.route("**/api/terrain/**", async (route) => {
          const path = new URL(route.request().url()).pathname;
          if (path.includes("/decorations/")) return route.fulfill({ json: [] });
          urls.push(path);
          await route.fulfill({ contentType: "application/gzip", body: gzipSync(raw) });
        });
        const scene = page.locator("canvas[aria-label='3D-Bauplan']");
        await page.goto(origin);
        await expect(scene).toHaveAttribute("data-terrain", "0");
        await page.getByRole("button", { name: "Projekte", exact: true }).click();
        await page.getByRole("button", { name: project.name, exact: true }).click();
        await expect(scene).toHaveAttribute("data-terrain", "1");
        await expect(page.locator("dialog[open]")).toHaveCount(0);
        await expect(page.locator("output")).toHaveText("Y 70");
        await expect(page.getByRole("status", { name: "Speicherstatus" })).toHaveText("Gespeichert · synchronisiert Revision 1");
        await page.reload();
        await expect(scene).toHaveAttribute("data-terrain", "1");
        expect(urls).toEqual(["/api/terrain/world_the_nether/-2/-1"]);
      } finally {
        await page.close();
      }
    }
    const response = await fetch(origin + "/api/projects/" + id);
    expect(response.headers.get("etag")).toBe('"1"');
    expect(await response.json()).toEqual(project);
  } finally {
    await close();
  }
});

it("opens the resource-pack importer for the first time offline under the production CSP", async ({
  page,
  context,
}) => {
  const { server, close } = app(":memory:");
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw Error("port");
  try {
    await page.goto(`http://127.0.0.1:${address.port}/`);
    await page.getByRole("button", { name: "Projekte", exact: true }).click();
    await expect(
      page.getByRole("status", { name: "Offline-Start" }),
    ).toHaveText("Offline-Start bereit");
    await context.setOffline(true);
    await page.reload();
    const scene = page.locator("canvas[aria-label='3D-Bauplan']");
    await expect(scene).toHaveAttribute("data-ready", "true");
    const colorPng = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 16;
      const context = canvas.getContext("2d")!;
      context.fillStyle = "#d1509a";
      context.fillRect(0, 0, 16, 16);
      return canvas.toDataURL("image/png").split(",")[1];
    });
    const zip = new ZipWriter(new Uint8ArrayWriter(), { useWebWorkers: false });
    await zip.add(
      "assets/minecraft/textures/block/stone.png",
      new Uint8ArrayReader(new Uint8Array(Buffer.from(colorPng, "base64"))),
    );
    const model = "assets/minecraft/models/block/stone.json";
    await zip.add(
      model,
      new Uint8ArrayReader(
        new TextEncoder().encode(
          JSON.stringify({
            parent: "minecraft:block/cube_all",
            textures: { all: "minecraft:block/stone" },
          }),
        ),
      ),
    );
    await page.getByLabel("Kamerawinkel").selectOption("textures");
    await page.getByLabel("Resource Pack (ZIP)").setInputFiles({
      name: "own.zip",
      mimeType: "application/zip",
      buffer: Buffer.from(await zip.close()),
    });
    await page
      .getByRole("button", {
        name: "Texturen und Modelle übernehmen",
        exact: true,
      })
      .click();
    await expect(scene).toHaveAttribute("data-local-textures", "1");
    await expect(scene).toHaveAttribute("data-local-models", "1");
    await page.reload();
    await expect(scene).toHaveAttribute("data-local-textures", "1");
    await expect(scene).toHaveAttribute("data-local-models", "1");
  } finally {
    await close();
  }
});
