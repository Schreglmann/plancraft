import { Uint8ArrayReader, Uint8ArrayWriter, ZipWriter } from "@zip.js/zip.js";
import { expect, test, type Page } from "@playwright/test";

const png = async (
  page: Page,
  side: number,
  color = "#d600e4",
  cutout = false,
) =>
  Buffer.from(
    await page.evaluate(
      ({ side, color, cutout }) => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = side;
        const context = canvas.getContext("2d")!;
        context.fillStyle = color;
        context.fillRect(0, 0, side, side);
        if (cutout) context.clearRect(side / 4, side / 4, side / 2, side / 2);
        return canvas.toDataURL("image/png").split(",")[1];
      },
      { side, color, cutout },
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
  await page.getByText("Import", { exact: true }).click();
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
  await expect(
    page.getByRole("heading", { name: "Projekte", exact: true }),
  ).toHaveCount(0);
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

test("previews and atomically applies supported textures from a local resource pack", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const scene = page.locator("canvas[aria-label='3D-Bauplan']");
  const camera = page.getByLabel("Kamerawinkel");
  const dialog = page.getByRole("dialog", { name: "Lokale Blocktexturen" });
  const zip = dialog.getByLabel("Resource Pack (ZIP)", { exact: true });
  const apply = dialog.getByRole("button", { name: "Texturen übernehmen" });
  const snap = () => scene.screenshot({ animations: "disabled" });
  const open = () => camera.selectOption("textures");
  const close = () =>
    dialog.getByRole("button", { name: "Schließen", exact: true }).click();
  const pine = await png(page, 16, "#12aced");
  const end = await png(page, 16, "#eb7325");
  const pack = async (entries: [string, Buffer][]) => {
    const writer = new ZipWriter(new Uint8ArrayWriter(), {
      useWebWorkers: false,
    });
    for (const [name, content] of entries)
      await writer.add(name, new Uint8ArrayReader(new Uint8Array(content)), {
        level: name.endsWith("_top.png") ? 0 : 6,
      });
    return {
      name: "own-pack.zip",
      mimeType: "application/zip",
      buffer: Buffer.from(await writer.close()),
    };
  };
  const assets = "assets/minecraft/textures/block/";
  await expect(scene).toHaveAttribute("data-ready", "true");
  const before = await snap();
  await open();
  await zip.setInputFiles(
    await pack([
      [assets + "spruce_planks.png", pine],
      [assets + "oak_log_top.png", end],
      [assets + "stone.png.mcmeta", Buffer.from("ignored")],
      ["another/" + assets + "bricks.png", Buffer.from("ignored")],
    ]),
  );
  await expect(
    dialog.getByText("2 passende Texturen", { exact: false }),
  ).toBeVisible();
  await expect(scene).toHaveAttribute("data-local-textures", "0");
  await page.screenshot({
    path: "artifacts/Plancraft-Resource-Pack.png",
    animations: "disabled",
  });
  await apply.click();
  await expect(scene).toHaveAttribute("data-local-textures", "2");
  await close();
  const after = await snap();
  expect(after.equals(before)).toBe(false);
  await open();
  await zip.setInputFiles(await pack([[assets + "spruce_planks.png", end]]));
  await expect(
    dialog.getByText("1 vorhandene Textur wird ersetzt", { exact: false }),
  ).toBeVisible();
  await close();
  expect((await snap()).equals(after)).toBe(true);
  await open();
  await zip.setInputFiles(
    await pack([
      [assets + "spruce_planks.png", end],
      [assets + "stone.png", Buffer.from("not a PNG")],
    ]),
  );
  await expect(dialog.getByRole("alert")).toContainText("PNG");
  await expect(apply).toHaveCount(0);
  await close();
  await page.reload();
  await expect(scene).toHaveAttribute("data-local-textures", "2");
  expect((await snap()).equals(after)).toBe(true);
});

test("updates slab and stair surfaces through their source textures without changing placements", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 700 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const blocks = [
    { id: "minecraft:oak_slab", x: -1, y: 0, z: 0, states: { type: "top" } },
    {
      id: "minecraft:brick_stairs",
      x: 1,
      y: 0,
      z: 0,
      states: { facing: "south", half: "bottom", shape: "outer_left" },
    },
  ];
  await button("Projekte").click();
  await page.getByText("Import", { exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "Stufen.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "plancraft",
        version: 1,
        name: "Stufen",
        built: [],
        blocks,
      }),
    ),
  });
  await button("Als neues Projekt importieren").click();
  await expect(
    page.getByRole("heading", { name: "Projekte", exact: true }),
  ).toHaveCount(0);
  const scene = page.locator("canvas[aria-label='3D-Bauplan']");
  const camera = page.getByLabel("Kamerawinkel");
  await expect(scene).toHaveAttribute("data-ready", "true");
  await camera.selectOption("south");
  const snap = () => scene.screenshot({ animations: "disabled" });
  const before = await snap();
  const dialog = page.getByRole("dialog", { name: "Lokale Blocktexturen" });
  async function upload(id: string, color: string) {
    await camera.selectOption("textures");
    await dialog.getByLabel("Block").selectOption(id);
    await dialog.getByLabel("PNG-Datei").setInputFiles({
      name: "own.png",
      mimeType: "image/png",
      buffer: await png(page, 16, color),
    });
    await expect(dialog.getByRole("status")).toHaveText("Lokale PNG aktiv");
    await dialog
      .getByRole("button", { name: "Schließen", exact: true })
      .click();
  }
  await upload("minecraft:oak_planks", "#09d253");
  const withSlab = await snap();
  expect(withSlab.equals(before)).toBe(false);
  await upload("minecraft:bricks", "#eb7325");
  const withBoth = await snap();
  expect(withBoth.equals(withSlab)).toBe(false);
  await page.screenshot({
    path: "artifacts/Plancraft-Teilblocktexturen.png",
    animations: "disabled",
  });
  await page.reload();
  await expect(scene).toHaveAttribute("data-local-textures", "2");
  await camera.selectOption("south");
  expect((await snap()).equals(withBoth)).toBe(true);
  await camera.selectOption("textures");
  await dialog.getByLabel("Block").selectOption("minecraft:bricks");
  await dialog
    .getByRole("button", { name: "Standardtextur wiederherstellen" })
    .click();
  await expect(dialog.getByRole("status")).toHaveText("Standardtextur aktiv");
  await dialog.getByRole("button", { name: "Schließen", exact: true }).click();
  expect((await snap()).equals(withSlab)).toBe(true);
  await button("Projekte").click();
  await page.getByText("Export", { exact: true }).click();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    button("JSON herunterladen").click(),
  ]);
  const exported = JSON.parse(
    await (
      await import("node:fs/promises")
    ).readFile(await file.path(), "utf8"),
  );
  expect(exported.blocks).toEqual(blocks);
});

test("renders and persists independent door halves from a resource pack", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const blocks = ["lower", "upper"].map((half, y) => ({
    id: "minecraft:oak_door",
    x: 0,
    y,
    z: 0,
    states: { facing: "north", half, hinge: "left", open: "false" },
  }));
  await button("Projekte").click();
  await page.getByText("Import", { exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "Door.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        version: 1,
        format: "plancraft",
        name: "Door",
        built: [],
        blocks,
      }),
    ),
  });
  await button("Als neues Projekt importieren").click();
  await expect(
    page.getByRole("heading", { name: "Projekte", exact: true }),
  ).toHaveCount(0);
  const camera = page.getByLabel("Kamerawinkel");
  const scene = page.locator("canvas[aria-label='3D-Bauplan']");
  const dialog = page.getByRole("dialog", { name: "Lokale Blocktexturen" });
  const snapshot = () => scene.screenshot({ animations: "disabled" });
  await expect(scene).toHaveAttribute("data-ready", "true");
  const writer = new ZipWriter(new Uint8ArrayWriter(), {
    useWebWorkers: false,
  });
  for (const [part, color] of [
    ["bottom", "#0cf919"],
    ["top", "#ff0af7"],
  ]) {
    await writer.add(
      `assets/minecraft/textures/block/oak_door_${part}.png`,
      new Uint8ArrayReader(
        new Uint8Array(await png(page, 16, color, part === "top")),
      ),
    );
  }
  await camera.selectOption("textures");
  await dialog.getByLabel("Resource Pack (ZIP)").setInputFiles({
    name: "door.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(await writer.close()),
  });
  await expect(
    dialog.getByText("2 passende Texturen", { exact: false }),
  ).toBeVisible();
  await button("Texturen übernehmen").click();
  await expect(scene).toHaveAttribute("data-local-textures", "2");
  await button("Schließen").click();
  await camera.selectOption("south");
  const both = await snapshot();
  const colors = (image: Buffer) =>
    page.evaluate(async (data) => {
      const img = new Image();
      img.src = "data:image/png;base64," + data;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const rgba = ctx.getImageData(0, 0, c.width, c.height).data;
      let green = 0,
        pink = 0,
        greenY = 0,
        pinkY = 0;
      for (let i = 0; i < rgba.length; i += 4) {
        const [r, g, b] = [rgba[i], rgba[i + 1], rgba[i + 2]];
        const y = Math.floor(i / 4 / c.width);
        if (g > 125 && r < 70 && b < 85) {
          green++;
          greenY += y;
        }
        if (r > 125 && b > 125 && g < 70) {
          pink++;
          pinkY += y;
        }
      }
      return { green, pink, greenY: greenY / green, pinkY: pinkY / pink };
    }, image.toString("base64"));
  const active = await colors(both);
  expect(active.green).toBeGreaterThan(100);
  expect(active.pink).toBeGreaterThan(100);
  expect(active.pink).toBeLessThan(active.green * 0.9);
  expect(active.pinkY).toBeLessThan(active.greenY);
  await page.screenshot({
    path: "artifacts/Plancraft-Door-Halves.png",
    animations: "disabled",
  });
  await page.reload();
  await expect(scene).toHaveAttribute("data-local-textures", "2");
  await camera.selectOption("south");
  expect((await snapshot()).equals(both)).toBe(true);
  await camera.selectOption("textures");
  await dialog.getByLabel("Block").selectOption("minecraft:oak_door");
  await dialog.getByLabel("Türhälfte").selectOption("upper");
  await button("Standardtextur wiederherstellen").click();
  await expect(dialog.getByRole("status")).toHaveText("Standardtextur aktiv");
  await dialog.getByLabel("Türhälfte").selectOption("lower");
  await expect(dialog.getByRole("status")).toHaveText("Lokale PNG aktiv");
  await button("Schließen").click();
  const after = await colors(await snapshot());
  expect(after.pink).toBe(0);
  expect(after.green).toBe(active.green);
  await button("Projekte").click();
  await page.getByText("Export", { exact: true }).click();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    button("JSON herunterladen").click(),
  ]);
  const { readFile } = await import("node:fs/promises");
  expect(JSON.parse(await readFile(await file.path(), "utf8")).blocks).toEqual(
    blocks,
  );
});

test("samples the correct half of a full-block texture on slab side faces", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 700 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Projekte").click();
  await page.getByText("Import", { exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "UV.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        version: 1,
        format: "plancraft",
        name: "UV",
        built: [],
        blocks: [
          {
            id: "minecraft:oak_slab",
            x: -1,
            y: 0,
            z: 0,
            states: { type: "bottom" },
          },
          {
            id: "minecraft:oak_slab",
            x: 1,
            y: 0,
            z: 0,
            states: { type: "top" },
          },
        ],
      }),
    ),
  });
  await button("Als neues Projekt importieren").click();
  await expect(
    page.getByRole("heading", { name: "Projekte", exact: true }),
  ).toHaveCount(0);
  const image = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 16;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ff0000";
    ctx.fillRect(0, 0, 16, 8);
    ctx.fillStyle = "#00ff00";
    ctx.fillRect(0, 8, 16, 8);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  const camera = page.getByLabel("Kamerawinkel");
  await camera.selectOption("textures");
  const dialog = page.getByRole("dialog", { name: "Lokale Blocktexturen" });
  await dialog.getByLabel("Block").selectOption("minecraft:oak_planks");
  await dialog.getByLabel("PNG-Datei").setInputFiles({
    name: "half.png",
    mimeType: "image/png",
    buffer: Buffer.from(image, "base64"),
  });
  await expect(dialog.getByRole("status")).toHaveText("Lokale PNG aktiv");
  await dialog.getByRole("button", { name: "Schließen", exact: true }).click();
  await camera.selectOption("south");
  const scene = page.locator("canvas[aria-label='3D-Bauplan']");
  const screenshot = await scene.screenshot({ animations: "disabled" });
  const halves = await page.evaluate(async (data) => {
    const img = new Image();
    img.src = "data:image/png;base64," + data;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    const { width, height } = canvas;
    const stats = [
      { red: 0, green: 0 },
      { red: 0, green: 0 },
    ];
    const pixels = ctx.getImageData(0, 0, width, height).data;
    for (let y = Math.round(height * 0.25); y < height * 0.75; y++) {
      for (let x = Math.round(width * 0.15); x < width * 0.85; x++) {
        const i = (y * width + x) * 4;
        const part = stats[x < width / 2 ? 0 : 1];
        if (pixels[i] > 100 && pixels[i + 1] < 25 && pixels[i + 2] < 25)
          part.red++;
        if (pixels[i + 1] > 100 && pixels[i] < 25 && pixels[i + 2] < 25)
          part.green++;
      }
    }
    return stats;
  }, screenshot.toString("base64"));
  expect(halves[0].green).toBeGreaterThan(50);
  expect(halves[0].red).toBeLessThan(5);
  expect(halves[1].red).toBeGreaterThan(50);
  expect(halves[1].green).toBeLessThan(5);
  await page.screenshot({
    path: "artifacts/Plancraft-UV-Test.png",
    animations: "disabled",
  });
});

test("previews a local block model, keeps its picked ID, and restores the standard cube", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 700 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Projekte").click();
  await page.getByText("Import", { exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "Modell.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        version: 1,
        format: "plancraft",
        name: "Modell",
        built: [],
        blocks: [{ id: "minecraft:stone", x: 0, y: 0, z: 0, states: {} }],
      }),
    ),
  });
  await button("Als neues Projekt importieren").click();
  await expect(
    page.getByRole("heading", { name: "Projekte", exact: true }),
  ).toHaveCount(0);
  const camera = page.getByLabel("Kamerawinkel");
  const scene = page.locator("canvas[aria-label='3D-Bauplan']");
  const dialog = page.getByRole("dialog", { name: "Lokale Blocktexturen" });
  await expect(scene).toHaveAttribute("data-ready", "true");
  const snap = () => scene.screenshot({ animations: "disabled" });
  await button("Einzeln").click();
  await camera.selectOption("top");
  const originalTile = await snap();
  await button("Gesamt").click();
  await camera.selectOption("south");
  const before = await snap();
  const writer = new ZipWriter(new Uint8ArrayWriter(), {
    useWebWorkers: false,
  });
  const stone = "assets/minecraft/models/block/stone.json";
  const content = await (
    await import("node:fs/promises")
  ).readFile(`examples/resource-pack/${stone}`);
  await writer.add(stone, new Uint8ArrayReader(new Uint8Array(content)));
  await writer.add(
    "assets/minecraft/models/block/cobblestone.json",
    new Uint8ArrayReader(
      new TextEncoder().encode(
        JSON.stringify({
          parent: "minecraft:block/custom_cube",
          textures: { all: "minecraft:block/cobblestone" },
        }),
      ),
    ),
  );
  await camera.selectOption("textures");
  await dialog.getByLabel("Resource Pack (ZIP)").setInputFiles({
    name: "models.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(await writer.close()),
  });
  await expect(
    dialog.getByText("1 passendes Modell", { exact: false }),
  ).toBeVisible();
  await expect(
    dialog.getByText("1 nicht unterstütztes Modell", { exact: false }),
  ).toBeVisible();
  await expect(scene).toHaveAttribute("data-local-models", "0");
  await button("Modelle übernehmen").click();
  await expect(scene).toHaveAttribute("data-local-models", "1");
  await button("Schließen").click();
  await camera.selectOption("south");
  await expect(camera).toHaveValue("south");
  const after = await snap();
  expect(after.equals(before)).toBe(false);
  await page.screenshot({
    path: "artifacts/Plancraft-Blockmodell.png",
    animations: "disabled",
  });
  await button("Einzeln").click();
  await camera.selectOption("top");
  expect((await snap()).equals(originalTile)).toBe(true);
  await page.reload();
  await expect(scene).toHaveAttribute("data-local-models", "1");
  await button("Gesamt").click();
  await camera.selectOption("south");
  expect((await snap()).equals(after)).toBe(true);
  const bounds = (await scene.boundingBox())!;
  await scene.click({
    position: { x: bounds.width / 2, y: bounds.height / 2 + 8 },
  });
  await expect(page.getByTestId("selection")).toContainText(
    "Stone · 0 / 0 / 0",
  );
  await scene.click({
    position: { x: bounds.width / 2, y: bounds.height / 2 - 8 },
  });
  await expect(page.getByTestId("selection")).toHaveCount(0);
  await camera.selectOption("textures");
  await dialog.getByLabel("Block").selectOption("minecraft:stone");
  await button("Standardmodell wiederherstellen").click();
  await expect(scene).toHaveAttribute("data-local-models", "0");
  await button("Schließen").click();
  // Clear the outline before comparing the restored render to its initial render.
  await scene.click({
    position: { x: bounds.width * 0.85, y: bounds.height * 0.35 },
  });
  expect((await snap()).equals(before)).toBe(true);
});

test("renders cutout windows from a local trapdoor PNG on open and closed panels", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 700 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Projekte").click();
  await page.getByText("Import", { exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "Panels.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        version: 1,
        format: "plancraft",
        name: "Panels",
        built: [],
        blocks: [
          {
            id: "minecraft:oak_trapdoor",
            x: -1,
            y: 0,
            z: 0,
            states: { open: "true", facing: "north", half: "bottom" },
          },
          {
            id: "minecraft:oak_trapdoor",
            x: 1,
            y: 0,
            z: 0,
            states: { open: "false", facing: "north", half: "bottom" },
          },
        ],
      }),
    ),
  });
  await button("Als neues Projekt importieren").click();
  await expect(
    page.getByRole("heading", { name: "Projekte", exact: true }),
  ).toHaveCount(0);
  const camera = page.getByLabel("Kamerawinkel");
  const scene = page.locator("canvas[aria-label='3D-Bauplan']");
  const dialog = page.getByRole("dialog", { name: "Lokale Blocktexturen" });
  const snap = () => scene.screenshot({ animations: "disabled" });
  const texture = Buffer.from(
    await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 16;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#d15d12";
      ctx.fillRect(0, 0, 16, 16);
      ctx.clearRect(3, 3, 10, 10);
      return canvas.toDataURL("image/png").split(",")[1];
    }),
    "base64",
  );
  async function apply(image: Buffer) {
    await camera.selectOption("textures");
    await dialog.getByLabel("Block").selectOption("minecraft:oak_trapdoor");
    await dialog.getByLabel("PNG-Datei").setInputFiles({
      name: "trapdoor.png",
      mimeType: "image/png",
      buffer: image,
    });
    await expect(dialog.getByRole("status")).toHaveText("Lokale PNG aktiv");
    await dialog
      .getByRole("button", { name: "Schließen", exact: true })
      .click();
  }
  await apply(await png(page, 16, "#d15d12"));
  await camera.selectOption("south");
  const solid = await snap();
  await apply(texture);
  await camera.selectOption("south");
  const cutout = await snap();
  const counts = await page.evaluate(
    async (images) => {
      const counts: number[] = [];
      for (const data of images) {
        const img = new Image();
        img.src = "data:image/png;base64," + data;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        const rgba = ctx.getImageData(0, 0, c.width, c.height).data;
        let count = 0;
        for (let i = 0; i < rgba.length; i += 4)
          if (rgba[i] > 115 && rgba[i + 1] < 110 && rgba[i + 2] < 45) count++;
        counts.push(count);
      }
      return counts;
    },
    [solid, cutout].map((image) => image.toString("base64")),
  );
  expect(counts[1]).toBeGreaterThan(50);
  expect(counts[1]).toBeLessThan(counts[0] * 0.85);
  await page.reload();
  await expect(scene).toHaveAttribute("data-local-textures", "1");
  await camera.selectOption("south");
  expect((await snap()).equals(cutout)).toBe(true);
  await camera.selectOption("iso");
  await page.screenshot({
    path: "artifacts/Plancraft-Trapdoors.png",
    animations: "disabled",
  });
});
