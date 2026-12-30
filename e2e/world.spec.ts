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
    if (req.url().includes("/api/terrain/")) requests++;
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

test("loads terrain around an imported project's own location without moving the plan", async ({ page }) => {
  const raw = Buffer.alloc(20 + 9 * 4);
  raw.set([1, 1, 3]);
  raw.write("position", 8);
  raw[17] = 33;
  [0, 100, 0, 0, 100, 32, 32, 100, 32].forEach((value, i) =>
    raw.writeFloatLE(value, 20 + i * 4),
  );
  const requests: string[] = [];
  await page.route("**/api/terrain/**", async (route) => {
    requests.push(new URL(route.request().url()).pathname);
    await route.fulfill({ contentType: "application/gzip", body: gzipSync(raw) });
  });
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await btn("Projekte").click();
  await page.getByText("Import", { exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "Positionierter-Bauplan.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({
      format: "plancraft", version: 1, name: "Positionierter Bauplan",
      origin: { x: -180, y: 101, z: 461 },
      blocks: [{ x: 2, y: 3, z: 4, id: "minecraft:stone", states: {} }],
      built: [],
    })),
  });
  await btn("Als neues Projekt importieren").click();
  await expect(page.getByRole("heading", { name: "Projekte", exact: true })).toHaveCount(0);
  await expect(page.locator("output")).toHaveText("Y 104");
  await btn("BlueMap").click();
  await expect(page.getByLabel("X", { exact: true })).toHaveValue("-178");
  await expect(page.getByLabel("Y", { exact: true })).toHaveValue("104");
  await expect(page.getByLabel("Z", { exact: true })).toHaveValue("465");
  await expect(page.getByLabel("Plan an diese Koordinaten verschieben")).not.toBeChecked();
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
  await expect(page.getByRole("status", { name: "Speicherstatus" })).toHaveText("Gespeichert");
  await page.reload();
  await expect(scene).toHaveAttribute("data-terrain", "1");
  await expect(page.locator("output")).toHaveText("Y 104");
  expect(requests).toEqual(["/api/terrain/world/-6/14"]);
  await btn("Projekte").click();
  await page.getByText("Export", { exact: true }).click();
  const download = page.waitForEvent("download");
  await btn("JSON herunterladen").click();
  const saved = await (await import("node:fs/promises")).readFile(await (await download).path(), "utf8");
  expect(JSON.parse(saved).origin).toEqual({ x: -180, y: 101, z: 461 });
});

test("agent-marked BlueMap projects auto-load their bounded world area without moving the plan", async ({ page }) => {
  const raw = Buffer.alloc(20 + 9 * 4);
  raw.set([1, 1, 3]);
  raw.write("position", 8);
  raw[17] = 33;
  [0, 100, 0, 0, 100, 32, 32, 100, 32].forEach((value, i) =>
    raw.writeFloatLE(value, 20 + i * 4),
  );
  const requests: string[] = [];
  await page.route("**/api/terrain/**", async (route) => {
    requests.push(new URL(route.request().url()).pathname);
    await route.fulfill({ contentType: "application/gzip", body: gzipSync(raw) });
  });
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await btn("Projekte").click();
  await page.getByText("Import", { exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "Marked.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({
      format: "plancraft", version: 1, name: "Marked",
      origin: { x: -180, y: 101, z: 461 },
      blueMap: { map: "world", radius: 0 },
      blocks: [{ x: 2, y: 3, z: 4, id: "minecraft:stone", states: {} }], built: [],
    })),
  });
  await btn("Als neues Projekt importieren").click();
  await expect(page.getByRole("heading", { name: "Projekte", exact: true })).toHaveCount(0);
  await expect(page.locator("canvas[aria-label='3D-Bauplan']")).toHaveAttribute("data-terrain", "1");
  await expect(page.getByRole("heading", { name: "BlueMap", exact: true })).toHaveCount(0);
  await btn("BlueMap").click();
  await expect(page.getByTestId("tile-info")).toContainText("1 / 1", { timeout: 5000 });
  await expect(page.getByLabel("X", { exact: true })).toHaveValue("-178");
  await expect(page.getByLabel("Y", { exact: true })).toHaveValue("104");
  await expect(page.getByLabel("Z", { exact: true })).toHaveValue("465");
  await expect(page.getByLabel("Radius")).toHaveValue("0");
  await expect(page.getByLabel("Plan an diese Koordinaten verschieben")).not.toBeChecked();
  expect(requests).toEqual(["/api/terrain/world/-6/14"]);
  await btn("Karte schließen").click();
  await expect(page.locator("canvas[aria-label='3D-Bauplan']")).toHaveAttribute("data-terrain", "1");
  await expect(page.locator("output")).toHaveText("Y 104");
  await expect(page.getByRole("status", { name: "Speicherstatus" })).toHaveText("Gespeichert");
  await page.reload();
  await expect(page.getByRole("heading", { name: "BlueMap", exact: true })).toHaveCount(0);
  await expect(page.locator("canvas[aria-label='3D-Bauplan']")).toHaveAttribute("data-terrain", "1");
  expect(requests).toEqual(["/api/terrain/world/-6/14"]);
});

test("failed automatic terrain load stays recoverable through a manual retry", async ({ page }) => {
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
    return route.fulfill({ contentType: "application/gzip", body: gzipSync(raw) });
  });
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await btn("Projekte").click();
  await page.getByText("Import", { exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "Retry.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({
      format: "plancraft", version: 1, name: "Retry",
      origin: { x: 1000, y: 64, z: 1000 }, blueMap: { map: "world_the_end", radius: 0 },
      blocks: [{ x: 0, y: 0, z: 0, id: "minecraft:stone", states: {} }], built: [],
    })),
  });
  await btn("Als neues Projekt importieren").click();
  await expect(page.getByRole("alert")).toContainText("Keine Tiles verfügbar", { timeout: 5000 });
  await btn("Bereich laden").click();
  await expect(page.getByTestId("tile-info")).toContainText("1 / 1");
  expect(requests).toBe(2);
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
  expect(requests).toBe(1);
});
