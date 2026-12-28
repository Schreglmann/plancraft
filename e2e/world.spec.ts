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
    await button("BlueMap").click();
    await page.getByLabel("Radius").fill("0");
    await button("Bereich laden").click();
    await expect(page.getByTestId("tile-info")).toContainText("1 / 1", {
      timeout: 22000,
    });
    await button("Karte schließen").click();
    const scene = page.locator("canvas");
    await expect(scene).toHaveAttribute("data-terrain", "1");
    const withTerrain = await scene.screenshot();
    await button("BlueMap").click();
    await button("Terrain ausblenden").click();
    await expect(scene).toHaveAttribute("data-terrain", "0");
    await button("Karte schließen").click();
    expect((await scene.screenshot()).equals(withTerrain)).toBe(false);
    if (i === 0) {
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
