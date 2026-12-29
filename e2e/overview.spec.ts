import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test("loads the overview only on demand, reuses it and selects coordinates without changing Y", async ({
  page,
}) => {
  await page.goto("/");
  const png = Buffer.from(
    await page.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 501;
      c.height = 1002;
      const g = c.getContext("2d")!;
      g.fillStyle = "#38753a";
      g.fillRect(0, 0, c.width, 501);
      g.fillStyle = "red";
      g.fillRect(0, 501, c.width, 501);
      return c.toDataURL().split(",")[1];
    }),
    "base64",
  );
  const requests: string[] = [];
  const refreshes: string[] = [];
  let releaseTerrain!: () => void;
  const waitForTerrain = new Promise<void>((resolve) => {
    releaseTerrain = resolve;
  });
  await page.route("**/api/terrain/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const validator = route.request().headers()["if-none-match"];
    if (validator) {
      refreshes.push(validator);
      await route.fulfill({ contentType: "image/png", body: png });
      return;
    }
    requests.push(path);
    if (
      [
        "/api/terrain/overview/world/-1/1",
        "/api/terrain/overview/2/world/-1/0",
        "/api/terrain/overview/3/world/-1/0",
      ].includes(path)
    )
      await route.fulfill({
        contentType: "image/png",
        body: png,
        headers: { ETag: '"test-map"' },
      });
    else {
      await waitForTerrain;
      await route.fulfill({ status: 404 });
    }
  });
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const field = (name: string) =>
    page.getByRole("spinbutton", { name, exact: true });
  await btn("BlueMap").tap();
  await field("X").fill("-1");
  await field("Z").fill("500");
  await field("Y").fill("78");
  await field("Radius").fill("0");
  expect(requests).toEqual([]);
  await btn("Kartenvorschau laden").tap({ timeout: 2000 });
  const map = page.getByTestId("overview-canvas");
  await expect(map).toBeVisible();
  const rgba = await map.evaluate((e: HTMLCanvasElement) => [
    ...e.getContext("2d")!.getImageData(1, 499, 1, 1).data,
  ]);
  expect(rgba).toEqual([56, 117, 58, 255]);
  const { width, height } = (await map.boundingBox())!;
  await map.tap({ position: { x: width * 0.75, y: height * 0.25 } });
  await expect(field("X")).toHaveValue(/^-12[45]$/);
  await expect(field("Z")).toHaveValue(/^62[3-6]$/);
  await expect(field("Y")).toHaveValue("78");
  expect(requests).toEqual(["/api/terrain/overview/world/-1/1"]);
  await page.screenshot({
    path: "artifacts/BlueMap-Auswahl-Testkarte.png",
    animations: "disabled",
  });
  const chosenX = await field("X").inputValue();
  await btn("Bereich laden").tap();
  try {
    await expect(btn("Bitte warten …")).toBeDisabled();
    const rect = (await map.boundingBox())!;
    await map.dispatchEvent("click", {
      clientX: rect.x + rect.width * 0.25,
      clientY: rect.y + rect.height * 0.25,
    });
    await expect(field("X")).toHaveValue(chosenX, { timeout: 600 });
  } finally {
    releaseTerrain();
  }
  await expect(page.getByRole("alert")).toContainText("Keine Tiles");
  expect(requests).toEqual([
    "/api/terrain/overview/world/-1/1",
    "/api/terrain/world/-4/19",
  ]);
  await btn("Karte schließen").tap();
  await page.reload();
  await btn("BlueMap").tap();
  await field("X").fill("-1");
  await field("Z").fill("500");
  await btn("Kartenvorschau laden").tap();
  await expect(map).toBeVisible();
  expect(requests).toHaveLength(2);
  const scale = page.getByLabel("Kartenausschnitt");
  await expect(scale).toHaveValue("1", { timeout: 1500 });
  await scale.selectOption("2");
  await expect(page.getByText("2500 × 2500 · N ↑")).toBeVisible();
  await scale.selectOption("3");
  await expect(page.getByText("12500 × 12500 · N ↑")).toBeVisible();
  await expect(field("X")).toHaveValue("-1");
  await expect(field("Z")).toHaveValue("500");
  await scale.selectOption("2");
  await expect(map).toBeVisible();
  expect(requests.slice(2)).toEqual([
    "/api/terrain/overview/2/world/-1/0",
    "/api/terrain/overview/3/world/-1/0",
  ]);
  expect(refreshes).toEqual([]);
  await btn("Kartenvorschau aktualisieren").tap();
  await expect(map).toBeVisible();
  expect(refreshes).toEqual(['"test-map"']);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await map.dispatchEvent("click", {
    clientX: (await map.boundingBox())!.x + width * 0.75,
    clientY: (await map.boundingBox())!.y + height * 0.25,
  });
  expect(Math.abs(Number(await field("X").inputValue()) + 625)).toBeLessThan(
    12,
  );
  expect(Math.abs(Number(await field("Z").inputValue()) - 625)).toBeLessThan(
    12,
  );
});

test("overview proxy only accepts explicit same-origin requests for known tiles", async ({
  request,
}) => {
  const path = "/api/terrain/overview/world/0/0";
  expect((await request.get(path)).status()).toBe(403);
  expect(
    (
      await request.get(path, {
        headers: { "X-Plancraft": "terrain", "Sec-Fetch-Site": "cross-site" },
      })
    ).status(),
  ).toBe(403);
  for (const bad of [
    "foreign/0/0",
    "world/60001/0",
    "world/0/0?url=other",
    "4/world/0/0",
    "3/world/2401/0",
  ]) {
    expect(
      (
        await request.get(`/api/terrain/overview/${bad}`, {
          headers: { "X-Plancraft": "terrain" },
        })
      ).status(),
    ).toBe(400);
  }
});

test("opt-in: load real BlueMap color pixels at every LOD through Plancraft", async ({
  page,
}) => {
  test.skip(
    process.env.PLANCRAFT_LIVE !== "1",
    "read-only real BlueMap test is opt-in",
  );
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("BlueMap").tap();
  await page.getByRole("spinbutton", { name: "X", exact: true }).fill("0");
  await page.getByRole("spinbutton", { name: "Z", exact: true }).fill("0");
  const scale = page.getByLabel("Kartenausschnitt");
  const map = page.getByTestId("overview-canvas");
  for (const [level, prefix] of [
    ["1", ""],
    ["2", "2/"],
    ["3", "3/"],
  ]) {
    const request = page.waitForResponse(
      `**/api/terrain/overview/${prefix}world/0/0`,
    );
    if (level === "1") await btn("Kartenvorschau laden").tap();
    else await scale.selectOption(level);
    expect((await request).status()).toBe(200);
    await expect(map).toBeVisible({ timeout: 17000 });
    expect(
      await map.evaluate((e: HTMLCanvasElement) => {
        const pixels = e
          .getContext("2d")!
          .getImageData(0, 0, e.width, e.height).data;
        return pixels.some((channel, i) => i % 4 === 3 && channel !== 0);
      }),
    ).toBe(true);
  }
});
