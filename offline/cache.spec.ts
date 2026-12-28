import { test, expect } from "@playwright/test";
test("cold offline start from installed shell, IndexedDB progress and worker", async ({
  page,
  context,
}) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(page.locator("link[rel=manifest]")).toHaveCount(1, {
    timeout: 1200,
  });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, {
    timeout: 6000,
  });
  const manifest = await page.evaluate(
    async () =>
      await (
        await fetch(
          document.querySelector<HTMLLinkElement>("link[rel=manifest]")!.href,
        )
      ).json(),
  );
  expect(manifest.display).toBe("standalone");
  expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(
    expect.arrayContaining(["192x192", "512x512"]),
  );
  await button("Projekte").click();
  await expect(page.getByRole("status", { name: "Offline-Start" })).toHaveText(
    "Offline-Start bereit",
    { timeout: 1500 },
  );
  await button("Projekte schließen").click();
  await button("Bauen").click();
  await button("Layer abschließen").click();
  await expect(page.getByRole("status", { name: "Speicherstatus" })).toHaveText(
    "Gespeichert",
  );
  const url = page.url();
  await page.close();
  await context.setOffline(true);
  const cold = await context.newPage();
  const response = await cold.goto(url);
  expect(response?.fromServiceWorker()).toBe(true);
  await expect(cold.locator("canvas")).toHaveAttribute("data-ready", "true");
  await cold.getByRole("button", { name: "Bauen", exact: true }).click();
  await expect(
    cold.getByRole("button", { name: "Layer öffnen" }),
  ).toBeVisible();
  await cold.getByRole("button", { name: "Projekte", exact: true }).click();
  await cold.locator("input[type=file]").setInputFiles({
    name: "lokal.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        version: 1,
        format: "plancraft",
        name: "Offline",
        built: [],
        blocks: [{ x: 1, y: 0, z: 0, id: "minecraft:stone", states: {} }],
      }),
    ),
  });
  await expect(cold.locator("article")).toContainText("1 Blocks");
  await cold
    .getByRole("button", { name: "Als neues Projekt importieren" })
    .click();
  await cold.reload();
  await expect(
    cold.getByRole("heading", { name: "Offline", exact: true }),
  ).toBeVisible();
  const urls = await cold.evaluate(async () => {
    const cache = await caches.open(
      (await caches.keys()).find((k) => k.startsWith("plancraft-shell-"))!,
    );
    return (await cache.keys()).map((r) => new URL(r.url).pathname);
  });
  expect(urls.length).toBeGreaterThan(4);
  expect(
    urls.every((path) =>
      /^\/(assets\/[^/]+\.(js|css)|index.html|manifest.webmanifest|icon-\d+.png)$/.test(
        path,
      ),
    ),
  ).toBe(true);
  expect(
    await cold.evaluate(async () => {
      try {
        await fetch("/api/terrain/world/0/0");
        return false;
      } catch {
        return true;
      }
    }),
  ).toBe(true);
});

test("a missing shell entry is not reported as ready", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.evaluate(async () => {
    const cache = await caches.open(
      (await caches.keys()).find((k) => k.startsWith("plancraft-shell-"))!,
    );
    await cache.delete("./index.html");
  });
  await page.getByRole("button", { name: "Projekte", exact: true }).click();
  await expect(page.getByRole("status", { name: "Offline-Start" })).toHaveText(
    "Offline-Start nicht verfügbar",
    { timeout: 1500 },
  );
  await page.getByRole("button", { name: "Offline-Start reparieren" }).click();
  await expect(page.getByRole("status", { name: "Offline-Start" })).toHaveText(
    "Offline-Start bereit",
  );
});
