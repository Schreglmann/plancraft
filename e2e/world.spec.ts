import { gzipSync } from "node:zlib";
import { test, expect } from "@playwright/test";
test("BlueMap proxy rejects arbitrary paths and simple cross-site requests", async ({
  request,
}) => {
  expect((await request.get("/api/terrain/world/0/0")).status()).toBe(403);
  const headers = { "X-Plancraft": "terrain" };
  for (const path of [
    "other/0/0",
    "world/1/x",
    "world/0/0?url=http://example.org",
    "world/1000001/0",
  ])
    expect(
      (await request.get("/api/terrain/" + path, { headers })).status(),
    ).toBe(400);
});

test("opt-in: load one public surface and reuse its IndexedDB copy", async ({
  page,
}) => {
  test.skip(
    process.env.PLANCRAFT_LIVE !== "1",
    "no external traffic by default",
  );
  let requests = 0;
  page.on("request", (req) => {
    if (
      req.url().includes("/api/terrain/") &&
      !req.url().includes("/decorations/")
    )
      requests++;
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  for (let i = 0; i < 2; i++) {
    await expect(button("BlueMap")).toBeVisible({ timeout: 2000 });
    if (i === 1)
      await expect(page.locator("canvas")).toHaveAttribute(
        "data-terrain",
        "1",
        { timeout: 2000 },
      );
    await button("BlueMap").click();
    if (!i) {
      await page.getByLabel("Radius").fill("0");
      await button("Bereich laden").click();
    }
    await expect(page.getByTestId("tile-info")).toContainText("1 / 1", {
      timeout: 22000,
    });
    await button("Karte schließen").click();
    const scene = page.locator("canvas");
    await expect(scene).toHaveAttribute("data-terrain", "1");
    if (i === 0) {
      await expect(scene).toHaveAttribute(
        "data-terrain-groups",
        /^(?:[1-9]\d*)$/,
      );
      await expect
        .poll(async () =>
          Number(await scene.getAttribute("data-terrain-vertices")),
        )
        .toBeLessThan(
          Number(await scene.getAttribute("data-terrain-source-vertices")),
        );
    }
    if (i === 1) {
      await button("Aushubplanung").click();
      await button("Oberfläche prüfen").click();
      await expect(page.getByTestId("crossings")).toContainText(
        "Kein Nachweis",
      );
      await button("Planung schließen").click();
    }
    const withTerrain = await scene.screenshot();
    await button("BlueMap").click();
    await button("Terrain ausblenden").click();
    await expect(scene).toHaveAttribute("data-terrain", "0");
    await button("Karte schließen").click();
    expect((await scene.screenshot()).equals(withTerrain)).toBe(false);
    if (i === 0) {
      await button("BlueMap").click();
      await button("Terrain einblenden").click();
      await button("Karte schließen").click();
      await expect(
        page.getByRole("status", { name: "Speicherstatus" }),
      ).toHaveText("Gespeichert");
      await page.reload();
      await expect(page.locator("output")).toHaveText("Y 81");
    }
  }
  expect(requests).toBe(1);
  expect(errors).toEqual([]);
});

test("cancelling an outstanding request leaves the original position intact", async ({
  page,
}) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/terrain/**", async (route) => {
    await pending;
    await route.abort();
  });
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("BlueMap").click();
  await btn("Bereich laden").click();
  await expect(btn("Karte schließen")).toBeEnabled({ timeout: 1500 });
  await btn("Karte schließen").click();
  release();
  await expect(page.locator("output")).toHaveText("Y 75");
  await expect(page.locator("canvas")).toHaveAttribute("data-terrain", "0");
});

test("loads terrain around an imported project's own location without moving the plan", async ({
  page,
}) => {
  const raw = Buffer.alloc(20 + 9 * 4);
  raw.set([1, 1, 3]);
  raw.write("position", 8);
  raw[17] = 33;
  [0, 100, 0, 0, 100, 32, 32, 100, 32].forEach((value, i) =>
    raw.writeFloatLE(value, 20 + i * 4),
  );
  const requests: string[] = [];
  await page.route("**/api/terrain/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (!path.includes("/decorations/")) requests.push(path);
    await route.fulfill({
      contentType: "application/gzip",
      body: gzipSync(raw),
    });
  });
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await btn("Projekte").click();
  await page.getByText("Import", { exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "Positionierter-Bauplan.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "plancraft",
        version: 1,
        name: "Positionierter Bauplan",
        origin: { x: -180, y: 101, z: 461 },
        blocks: [{ x: 2, y: 3, z: 4, id: "minecraft:stone", states: {} }],
        built: [],
      }),
    ),
  });
  await btn("Als neues Projekt importieren").click();
  await expect(
    page.getByRole("heading", { name: "Projekte", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator("output")).toHaveText("Y 104");
  await btn("BlueMap").click();
  await expect(page.getByLabel("X", { exact: true })).toHaveValue("-178");
  await expect(page.getByLabel("Y", { exact: true })).toHaveValue("104");
  await expect(page.getByLabel("Z", { exact: true })).toHaveValue("465");
  await expect(
    page.getByLabel("Plan an diese Koordinaten verschieben"),
  ).not.toBeChecked();
  await page.getByLabel("X", { exact: true }).fill("-176");
  await page.getByLabel("Y", { exact: true }).fill("130");
  await page.getByLabel("Z", { exact: true }).fill("463");
  await page.getByLabel("Radius").fill("0");
  await btn("Bereich laden").click();
  await expect(page.getByTestId("tile-info")).toContainText("1 / 1");
  await btn("Karte schließen").click();
  const scene = page.locator("canvas[aria-label='3D-Bauplan']");
  await expect(scene).toHaveAttribute("data-terrain", "1");
  await expect(page.locator("output")).toHaveText("Y 104");
  await expect(page.getByRole("status", { name: "Speicherstatus" })).toHaveText(
    "Gespeichert",
  );
  await page.reload();
  await expect(scene).toHaveAttribute("data-terrain", "1");
  await expect(page.locator("output")).toHaveText("Y 104");
  expect(requests).toEqual(["/api/terrain/world/-6/14"]);
  await btn("Projekte").click();
  await page.getByText("Export", { exact: true }).click();
  const download = page.waitForEvent("download");
  await btn("JSON herunterladen").click();
  const saved = await (
    await import("node:fs/promises")
  ).readFile(await (await download).path(), "utf8");
  expect(JSON.parse(saved).origin).toEqual({ x: -180, y: 101, z: 461 });
});

test("agent-marked BlueMap projects auto-load their bounded world area without moving the plan", async ({
  page,
}) => {
  const raw = Buffer.alloc(20 + 9 * 4);
  raw.set([1, 1, 3]);
  raw.write("position", 8);
  raw[17] = 33;
  [0, 100, 0, 0, 100, 32, 32, 100, 32].forEach((value, i) =>
    raw.writeFloatLE(value, 20 + i * 4),
  );
  const requests: string[] = [];
  await page.route("**/api/terrain/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (!path.includes("/decorations/")) requests.push(path);
    await route.fulfill({
      contentType: "application/gzip",
      body: gzipSync(raw),
    });
  });
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await btn("Projekte").click();
  await page.getByText("Import", { exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "Marked.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "plancraft",
        version: 1,
        name: "Marked",
        origin: { x: -180, y: 101, z: 461 },
        blueMap: { map: "world", radius: 0 },
        blocks: [{ x: 2, y: 3, z: 4, id: "minecraft:stone", states: {} }],
        built: [],
      }),
    ),
  });
  await btn("Als neues Projekt importieren").click();
  await expect(
    page.getByRole("heading", { name: "Projekte", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator("canvas[aria-label='3D-Bauplan']")).toHaveAttribute(
    "data-terrain",
    "1",
  );
  await expect(
    page.getByRole("heading", { name: "BlueMap", exact: true }),
  ).toHaveCount(0);
  await btn("BlueMap").click();
  await expect(page.getByTestId("tile-info")).toContainText("1 / 1", {
    timeout: 5000,
  });
  await expect(page.getByLabel("X", { exact: true })).toHaveValue("-178");
  await expect(page.getByLabel("Y", { exact: true })).toHaveValue("104");
  await expect(page.getByLabel("Z", { exact: true })).toHaveValue("465");
  await expect(page.getByLabel("Radius")).toHaveValue("0");
  await expect(
    page.getByLabel("Plan an diese Koordinaten verschieben"),
  ).not.toBeChecked();
  expect(requests).toEqual(["/api/terrain/world/-6/14"]);
  await btn("Karte schließen").click();
  await expect(page.locator("canvas[aria-label='3D-Bauplan']")).toHaveAttribute(
    "data-terrain",
    "1",
  );
  await expect(page.locator("output")).toHaveText("Y 104");
  await expect(page.getByRole("status", { name: "Speicherstatus" })).toHaveText(
    "Gespeichert",
  );
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "BlueMap", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator("canvas[aria-label='3D-Bauplan']")).toHaveAttribute(
    "data-terrain",
    "1",
  );
  expect(requests).toEqual(["/api/terrain/world/-6/14"]);
});

test("failed automatic terrain load stays recoverable through a manual retry", async ({
  page,
}) => {
  const raw = Buffer.alloc(20 + 9 * 4);
  raw.set([1, 1, 3]);
  raw.write("position", 8);
  raw[17] = 33;
  [0, 100, 0, 0, 100, 32, 32, 100, 32].forEach((value, i) =>
    raw.writeFloatLE(value, 20 + i * 4),
  );
  let requests = 0;
  await page.route("**/api/terrain/world_the_end/31/31", async (route) => {
    requests++;
    if (requests === 1) return route.fulfill({ status: 502 });
    return route.fulfill({
      contentType: "application/gzip",
      body: gzipSync(raw),
    });
  });
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await btn("Projekte").click();
  await page.getByText("Import", { exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "Retry.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "plancraft",
        version: 1,
        name: "Retry",
        origin: { x: 1000, y: 64, z: 1000 },
        blueMap: { map: "world_the_end", radius: 0 },
        blocks: [{ x: 0, y: 0, z: 0, id: "minecraft:stone", states: {} }],
        built: [],
      }),
    ),
  });
  await btn("Als neues Projekt importieren").click();
  await expect(page.getByRole("alert")).toContainText("Keine Tiles verfügbar", {
    timeout: 5000,
  });
  await btn("Bereich laden").click();
  await expect(page.getByTestId("tile-info")).toContainText("1 / 1");
  expect(requests).toBe(2);
});

test("renders opaque textured terrain and toggles decorations and caves without refetching", async ({
  page,
}, testInfo) => {
  const raw = Buffer.alloc(44 + 12 * 3 * 4 + 52);
  raw.set([1, 2, 12]);
  raw.write("sunlight", 8);
  raw[17] = 3;
  raw.set([15, 15, 15, 15, 15, 15, 15, 15, 15, 0, 0, 0], 20);
  raw.write("position", 32);
  raw[41] = 33;
  [
    6, 70, 6, 6, 70, 14, 14, 70, 6, 14, 70, 14, 14, 70, 6, 6, 70, 14, 7, 71, 7,
    7, 71, 8, 8, 71, 7, 8, 40, 8, 8, 40, 13, 13, 40, 8,
  ].forEach((value, i) => raw.writeFloatLE(value, 44 + i * 4));
  for (let i = 0; i < 4; i++) {
    raw.writeInt32LE(i, 188 + i * 12);
    raw.writeInt32LE(i * 3, 192 + i * 12);
    raw.writeInt32LE(3, 196 + i * 12);
  }
  raw.writeInt32LE(-1, 236);
  const paths: string[] = [];
  let catalogueRequests = 0;
  await page.route("**/api/terrain/decorations/world", async (route) => {
    catalogueRequests++;
    expect(route.request().headers()["x-plancraft-terrain-textures"]).toBe("1");
    await route.fulfill({
      json: {
        styles: ["grass", "water", "light", "stone"],
        slots: [
          "minecraft:grass_block|top",
          null,
          "minecraft:soul_torch",
          "minecraft:cobblestone",
        ],
      },
    });
  });
  await page.route("**/api/terrain/world/0/0", async (route) => {
    paths.push(new URL(route.request().url()).pathname);
    await route.fulfill({
      contentType: "application/gzip",
      body: gzipSync(raw),
    });
  });
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("BlueMap").click();
  await page.getByLabel("X", { exact: true }).fill("10");
  await page.getByLabel("Y", { exact: true }).fill("70");
  await page.getByLabel("Z", { exact: true }).fill("10");
  await page.getByLabel("Radius").fill("4");
  await page.getByLabel("Plan an diese Koordinaten verschieben").uncheck();
  await btn("Bereich laden").click();
  await expect(page.getByTestId("tile-info")).toContainText("1 / 1");
  await btn("Karte schließen").click();
  const canvas = page.locator("canvas[aria-label='3D-Bauplan']");
  await expect(canvas).toHaveAttribute("data-terrain-vertices", "12");
  await expect(canvas).toHaveAttribute(
    "data-terrain-bounds",
    "5.5,14.5,5.5,14.5",
  );
  await btn("Draufsicht").click();
  await btn("Nur Gelände").click();
  const png = await canvas.screenshot({
    animations: "disabled",
    path: testInfo.outputPath("terrain-materials.png"),
  });
  const colors = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const c = document.createElement("canvas");
    c.width = image.width;
    c.height = image.height;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    const bytes = ctx.getImageData(0, 0, c.width, c.height).data;
    const grass = new Set<number>(),
      water = new Set<number>();
    for (let i = 0; i < bytes.length; i += 4) {
      const [r, g, b] = [bytes[i], bytes[i + 1], bytes[i + 2]];
      if (g > r + 14 && g > b + 22) grass.add((r << 16) | (g << 8) | b);
      if (b > r + 27 && b > g + 15) water.add((r << 16) | (g << 8) | b);
    }
    return [grass.size, water.size];
  }, png.toString("base64"));
  expect(colors[0]).toBeGreaterThan(10);
  expect(colors[1]).toBeGreaterThan(10);
  // The already-loaded surface must update when the user replaces the plan's
  // matching texture, without a second terrain request.
  const override = await page.evaluate(() => {
    const tile = document.createElement("canvas");
    tile.width = tile.height = 16;
    const ctx = tile.getContext("2d")!;
    ctx.fillStyle = "#f2048a";
    ctx.fillRect(0, 0, 16, 16);
    return tile.toDataURL("image/png").split(",")[1];
  });
  await page.getByLabel("Kamerawinkel").selectOption("textures");
  const textures = page.getByRole("dialog", { name: "Lokale Blocktexturen" });
  await textures.getByLabel("Block").selectOption("minecraft:grass_block");
  await textures.getByLabel("Grasfläche").selectOption("top");
  await textures.getByLabel("PNG-Datei").setInputFiles({
    name: "grass-top.png",
    mimeType: "image/png",
    buffer: Buffer.from(override, "base64"),
  });
  await expect(textures.getByRole("status")).toHaveText("Lokale PNG aktiv");
  await textures
    .getByRole("button", { name: "Schließen", exact: true })
    .click();
  const changed = await canvas.screenshot({ animations: "disabled" });
  const tintedPixels = await page.evaluate(async (data) => {
    const img = new Image();
    img.src = `data:image/png;base64,${data}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    const bytes = ctx.getImageData(0, 0, c.width, c.height).data;
    let magenta = 0;
    for (let i = 0; i < bytes.length; i += 4)
      if (bytes[i] > 110 && bytes[i + 2] > 65 && bytes[i + 1] < 35) magenta++;
    return magenta;
  }, changed.toString("base64"));
  expect(tintedPixels).toBeGreaterThan(100);
  await btn("BlueMap").click();
  await page.getByText("Geländekategorien", { exact: true }).click();
  const lights = page.getByLabel("Fackeln und kleine Lichter");
  await expect(lights).toBeChecked();
  await lights.uncheck();
  await expect(canvas).toHaveAttribute("data-terrain-vertices", "9");
  await lights.check();
  await expect(canvas).toHaveAttribute("data-terrain-vertices", "12");
  const underground = page.getByLabel("Untergrund");
  await underground.uncheck();
  await expect(canvas).toHaveAttribute("data-terrain-vertices", "9");
  await underground.check();
  await expect(canvas).toHaveAttribute("data-terrain-vertices", "12");
  await lights.uncheck();
  await expect(canvas).toHaveAttribute("data-terrain-vertices", "9");
  await btn("Karte schließen").click();
  await expect(page.getByRole("status", { name: "Speicherstatus" })).toHaveText(
    "Gespeichert",
  );
  // Simulate a saved site from the build that did not recognise chest atlases.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("plancraft-v1");
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction("drafts", "readwrite");
          const store = tx.objectStore("drafts");
          const draft = store.get("cabin");
          draft.onsuccess = () => {
            const value = draft.result;
            if (!value?.site) {
              tx.abort();
              return;
            }
            value.site.materialRevision = 1;
            store.put(value, "cabin");
          };
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error ?? Error("Missing test draft"));
          };
        };
      }),
  );
  await page.reload();
  await expect.poll(() => catalogueRequests).toBe(2);
  await expect(canvas).toHaveAttribute("data-terrain-vertices", "9");
  await btn("BlueMap").click();
  const categorySummary = page.getByText("Geländekategorien", { exact: true });
  await expect(categorySummary).toBeVisible();
  await categorySummary.evaluate((summary) => {
    (summary.parentElement as HTMLDetailsElement).open = true;
  });
  await expect(page.getByLabel("Fackeln und kleine Lichter")).not.toBeChecked();
  expect(paths).toEqual(["/api/terrain/world/0/0"]);
});

test("the planned block wins over a coplanar BlueMap face", async ({
  page,
}) => {
  const raw = Buffer.alloc(20 + 6 * 3 * 4);
  raw.set([1, 1, 6]);
  raw.write("position", 8);
  raw[17] = 33;
  // A slightly inset plane with the same world Y as the block's top.
  [
    14.1, 71, 14.1, 14.1, 71, 14.9, 14.9, 71, 14.9, 14.1, 71, 14.1, 14.9, 71,
    14.9, 14.9, 71, 14.1,
  ].forEach((value, i) => raw.writeFloatLE(value, 20 + i * 4));
  await page.route("**/api/terrain/decorations/world", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route("**/api/terrain/world/0/0", (route) =>
    route.fulfill({ contentType: "application/gzip", body: gzipSync(raw) }),
  );
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Projekte").click();
  await page.getByText("Import", { exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "Ueberlagerung.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "plancraft",
        version: 1,
        name: "Überlagerung",
        origin: { x: 16, y: 70, z: 16 },
        built: [],
        blocks: [{ x: 0, y: 0, z: 0, id: "minecraft:stone", states: {} }],
      }),
    ),
  });
  await btn("Als neues Projekt importieren").click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await btn("Draufsicht").click();
  const scene = page.getByLabel("3D-Bauplan");
  const box = (await scene.boundingBox())!;
  const capture = () =>
    page.screenshot({
      animations: "disabled",
      clip: {
        x: Math.floor(box.x + box.width / 2 - 20),
        y: Math.floor(box.y + box.height / 2 - 20),
        width: 40,
        height: 40,
      },
    });
  const plan = await capture();
  await btn("BlueMap").click();
  await page.getByLabel("Radius").fill("0");
  await btn("Bereich laden").click();
  await expect(page.getByTestId("tile-info")).toContainText("1 / 1");
  await btn("Karte schließen").click();
  expect((await capture()).equals(plan)).toBe(true);
  const opacity = page.getByRole("slider", { name: "Gelände-Deckkraft" });
  await expect(opacity).toHaveValue("100");
  await btn("Nur Gelände").click();
  const solid = await capture();
  expect(solid.equals(plan)).toBe(false);
  await opacity.fill("45");
  await expect(opacity).toHaveAttribute("aria-valuetext", "45 %");
  expect((await capture()).equals(solid)).toBe(false);
  await btn("Nur Gelände").click();
  expect((await capture()).equals(plan)).toBe(true);
  await opacity.fill("0");
  await expect(scene).toHaveAttribute("data-terrain", "0");
  expect((await capture()).equals(plan)).toBe(true);
  await opacity.press("End");
  await expect(scene).toHaveAttribute("data-terrain", "1");
  await btn("Nur Gelände").click();
  expect((await capture()).equals(solid)).toBe(true);
});

test("faded terrain overlays only the nearest surface and keeps a plan behind it visible while orbiting", async ({
  page,
}) => {
  const raw = Buffer.alloc(20 + 12 * 3 * 4 + 28);
  raw.set([1, 1, 12]);
  raw.write("position", 8);
  raw[17] = 33;
  const quad = (y: number) => [
    9,
    y,
    9,
    9,
    y,
    20,
    20,
    y,
    20,
    9,
    y,
    9,
    20,
    y,
    20,
    20,
    y,
    9,
  ];
  [...quad(73), ...quad(64)].forEach((value, i) =>
    raw.writeFloatLE(value, 20 + i * 4),
  );
  [0, 0, 6, 1, 6, 6, -1].forEach((value, i) =>
    raw.writeInt32LE(value, 164 + i * 4),
  );
  await page.route("**/api/terrain/decorations/world", (route) =>
    route.fulfill({ json: ["stone", "nether"] }),
  );
  await page.route("**/api/terrain/world/0/0", (route) =>
    route.fulfill({ contentType: "application/gzip", body: gzipSync(raw) }),
  );
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Projekte").click();
  await page.getByText("Import", { exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "plan-under-terrain.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "plancraft",
        version: 1,
        name: "Plan unter Gelände",
        origin: { x: 13, y: 70, z: 13 },
        built: [],
        blocks: Array.from({ length: 64 }, (_, i) => ({
          x: i % 8,
          y: 0,
          z: i >> 3,
          id: "minecraft:gold_block",
          states: {},
        })),
      }),
    ),
  });
  await btn("Als neues Projekt importieren").click();
  await btn("BlueMap").click();
  await page.getByLabel("Y", { exact: true }).fill("70");
  await page.getByLabel("Radius").fill("0");
  await btn("Bereich laden").click();
  await expect(page.getByTestId("tile-info")).toContainText("1 / 1");
  await btn("Karte schließen").click();
  const scene = page.getByLabel("3D-Bauplan");
  if ((await btn("Details").getAttribute("aria-pressed")) === "true")
    await btn("Details").click();
  const opacity = page.getByRole("slider", { name: "Gelände-Deckkraft" });
  await opacity.fill("45");
  const box = (await scene.boundingBox())!;
  const x = Math.floor(box.x + box.width / 2),
    y = Math.floor(box.y + box.height / 2);
  const shot = () =>
    page.screenshot({
      animations: "disabled",
      clip: { x: x - 14, y: y - 14, width: 28, height: 28 },
    });
  const rotate = async (delta: number) => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + delta, y + 16, { steps: 5 });
    await page.mouse.up();
  };
  await btn("Draufsicht").click();
  const fadedPlan = await shot();
  await btn("Nur Gelände").click();
  expect((await shot()).equals(fadedPlan)).toBe(false);
  await page.getByLabel("Kamerawinkel").selectOption("iso");
  for (const delta of [34, -71]) {
    const previousAngle = await shot();
    await rotate(delta);
    const surfaceOnly = await shot();
    expect(surfaceOnly.equals(previousAngle)).toBe(false);
    await btn("BlueMap").click();
    await page.getByText("Geländekategorien", { exact: true }).click();
    const underground = page.getByLabel("Untergrund");
    await underground.uncheck();
    await btn("Karte schließen").click();
    await expect(scene).toHaveAttribute("data-terrain-vertices", "6");
    await btn("BlueMap").click();
    await page.getByText("Geländekategorien", { exact: true }).click();
    await underground.check();
    await btn("Karte schließen").click();
    await expect(scene).toHaveAttribute("data-terrain-vertices", "12");
    expect((await shot()).equals(surfaceOnly)).toBe(true);
  }
});

test("moves a clipping plane without changing the saved plan or material counts", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const scene = page.locator("canvas");
  await expect(scene).toHaveAttribute("data-ready", "true");
  const capture = () => scene.screenshot({ animations: "disabled" });
  const before = await capture();
  await expect(btn("Schnitt")).toBeVisible({ timeout: 1500 });
  await btn("Schnitt").click();
  for (const axis of ["X", "Y", "Z"]) {
    await btn("Schnitt " + axis).click();
    await page.getByRole("slider", { name: "Schnittebene" }).press("Home");
    await expect(
      page.getByRole("heading", { name: "Sichtbare Blocks 0" }),
    ).toBeVisible();
    expect((await capture()).equals(before)).toBe(false);
  }
  await btn("Schnitt aus").click();
  await expect(page.locator("output").first()).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Sichtbare Blocks 1047" }),
  ).toBeVisible();
  const after = await capture();

  expect(after.equals(before)).toBe(true);
  await expect(page.getByRole("status", { name: "Speicherstatus" })).toHaveText(
    "Lokal",
  );
});

test("planning zones survive reload and keep unknown excavation distinct", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await expect(btn("Aushubplanung")).toBeVisible({ timeout: 2000 });
  await btn("Aushubplanung").click();
  await page.getByLabel("Bis X").fill("2");
  await btn("Bereich hinzufügen").click();
  await page.getByLabel("Zonentyp").selectOption("clear");
  await btn("Bereich hinzufügen").click();
  await expect(page.getByTestId("dig")).toContainText("3 Zellen");
  await expect(page.getByTestId("dig")).toContainText("3 Plankonflikte");
  await btn("Planung schließen").click();
  await expect(page.getByRole("status", { name: "Speicherstatus" })).toHaveText(
    "Gespeichert",
  );
  await page.reload();
  await btn("Aushubplanung").click();
  await expect(page.getByTestId("dig")).toContainText("3 Plankonflikte");
  await btn("Bereich 2 entfernen").click();
  await expect(page.getByTestId("dig")).toContainText("0 Plankonflikte");
});
test("compares the same synthetic terrain with and without the plan, without another request", async ({
  page,
}) => {
  const raw = Buffer.alloc(20 + 6 * 3 * 4);
  raw.set([1, 1, 6]);
  raw.write("position", 8);
  raw[17] = 33;
  [0, 70, 0, 0, 70, 32, 32, 70, 32, 0, 70, 0, 32, 70, 32, 32, 70, 0].forEach(
    (value, i) => raw.writeFloatLE(value, 20 + i * 4),
  );
  let requests = 0;
  await page.route("**/api/terrain/world/0/0", async (route) => {
    requests++;
    await route.fulfill({
      contentType: "application/gzip",
      body: gzipSync(raw),
    });
  });
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const switchView = btn("Nur Gelände");
  await expect(switchView).toHaveCount(0);
  await btn("BlueMap").click();
  await page.getByLabel("Radius").fill("0");
  await btn("Bereich laden").click();
  await expect(page.getByTestId("tile-info")).toContainText("1 / 1");
  await btn("Karte schließen").click();
  await page.screenshot({
    path: "artifacts/Plancraft-Gelaendevergleich.png",
    animations: "disabled",
  });
  await btn("Draufsicht").click();
  const scene = page.locator("canvas[aria-label='3D-Bauplan']");
  if ((await btn("Details").getAttribute("aria-pressed")) === "true")
    await btn("Details").click();
  const box = (await scene.boundingBox())!;
  const snapshot = () =>
    page.screenshot({
      animations: "disabled",
      clip: {
        x: Math.floor(box.x + box.width / 2 - 105),
        y: Math.floor(box.y + box.height / 2 - 105),
        width: 210,
        height: 210,
      },
    });
  const before = await snapshot();
  const opacity = page.getByRole("slider", { name: "Gelände-Deckkraft" });
  await switchView.click({ timeout: 1800 });
  await expect(switchView).toHaveAttribute("aria-pressed", "true");
  await expect(scene).toHaveAttribute("data-terrain", "1");
  expect((await snapshot()).equals(before)).toBe(false);
  await switchView.click();
  expect((await snapshot()).equals(before)).toBe(true);
  await switchView.click();
  await btn("Editor").click();
  await expect(switchView).toHaveCount(0);
  expect((await snapshot()).equals(before)).toBe(true);
  await btn("Editor").click();
  await expect(switchView).toHaveAttribute("aria-pressed", "false");
  await opacity.fill("35");
  await expect(page.getByRole("status", { name: "Speicherstatus" })).toHaveText(
    "Gespeichert",
  );
  await page.reload();
  await expect(opacity).toHaveValue("35");
  await expect(scene).toHaveAttribute("data-terrain", "1");
  await page.setViewportSize({ width: 360, height: 740 });
  if ((await btn("Details").getAttribute("aria-pressed")) === "true")
    await btn("Details").click();
  await expect(page.locator(".views")).toBeInViewport({ ratio: 1 });
  const slider = (await opacity.boundingBox())!;
  await opacity.click({
    position: { x: slider.width - 6, y: slider.height / 2 },
  });
  await expect(opacity).not.toHaveValue("35");
  await page.screenshot({
    path: "artifacts/Plancraft-Gelaende-Deckkraft-Mobil.png",
  });
  expect(requests).toBe(1);
});
