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
  let releaseTerrain!: () => void;
  const waitForTerrain = new Promise<void>((resolve) => {
    releaseTerrain = resolve;
  });
  await page.route("**/api/terrain/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    requests.push(path);
    if (path === "/api/terrain/overview/world/-1/1")
      await route.fulfill({ contentType: "image/png", body: png });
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
});

test("overview proxy only accepts explicit same-origin requests for known LOD-1 tiles", async ({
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
  for (const bad of ["foreign/0/0", "world/60001/0", "world/0/0?url=other"]) {
    expect(
      (
        await request.get(`/api/terrain/overview/${bad}`, {
          headers: { "X-Plancraft": "terrain" },
        })
      ).status(),
    ).toBe(400);
  }
});

test("opt-in: load real BlueMap LOD-1 color pixels through Plancraft", async ({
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
  const request = page.waitForResponse("**/api/terrain/overview/world/0/0");
  await btn("Kartenvorschau laden").tap();
  expect((await request).status()).toBe(200);
  const map = page.getByTestId("overview-canvas");
  await expect(map).toBeVisible({ timeout: 17000 });
  expect(
    await map.evaluate((e: HTMLCanvasElement) => {
      const pixels = e
        .getContext("2d")!
        .getImageData(0, 0, e.width, e.height).data;
      return pixels.some((channel, i) => i % 4 === 3 && channel !== 0);
    }),
  ).toBe(true);
});
