import { test, expect, type Page } from "@playwright/test";
import { once } from "node:events";
import { app } from "../src/server/app";
test("laptop and tablet automatically continue the same project after offline edits", async ({
  browser,
}) => {
  const { server, close } = app(":memory:");
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error("port");
  const url = "http://127.0.0.1:" + addr.port;
  const laptop = await browser.newPage();
  const tablet = await browser.newPage({
    viewport: { width: 1024, height: 768 },
    hasTouch: true,
  });
  const btn = (p: Page, name: string) =>
    p.getByRole("button", { name, exact: true });
  const menu = (p: Page) => btn(p, "Projekte").click();
  async function remote() {
    const response = await fetch(url + "/api/projects", {
      signal: AbortSignal.timeout(5000),
    });
    expect(response.ok).toBe(true);
    return (await response.json()) as {
      id: string;
      name: string;
      revision: number;
    }[];
  }
  try {
    await Promise.all([laptop.goto(url), tablet.goto(url)]);
    await menu(laptop);
    await expect(
      laptop.getByText("Auf allen Geräten weiterbauen", { exact: true }),
    ).toHaveCount(0);
    expect(await remote()).toEqual([]);
    await laptop.getByText("Weitere Projektaktionen", { exact: false }).click();
    await btn(laptop, "Duplizieren").click();
    await expect(laptop.locator("dialog")).toHaveCount(0);
    await expect
      .poll(async () => (await remote()).map((p) => p.name))
      .toEqual(["Waldhütte (Kopie)"]);
    await btn(laptop, "Bauen").click();
    await btn(laptop, "Layer abschließen").click();
    await expect.poll(async () => (await remote())[0]?.revision).toBe(2);

    await menu(tablet);
    await btn(tablet, "Waldhütte (Kopie)").click();
    await expect(tablet.locator("dialog")).toHaveCount(0);
    await btn(tablet, "Bauen").click();
    await expect(btn(tablet, "Layer öffnen")).toBeVisible();
    await tablet.context().setOffline(true);
    await btn(tablet, "Nächster Layer").click();
    await btn(tablet, "Layer abschließen").click();
    await expect(btn(tablet, "Layer öffnen")).toBeVisible();
    expect((await remote())[0].revision).toBe(2);
    await menu(tablet);
    await btn(tablet, "Waldhütte").click();
    await expect(tablet.locator("dialog")).toHaveCount(0);
    const lockName = `plancraft-sync:${(await remote())[0].id}`;
    await tablet.evaluate(
      (name) =>
        new Promise<void>((ready) => {
          void navigator.locks.request(
            name,
            () =>
              new Promise<void>((release) => {
                window.addEventListener(
                  "plancraft-test-release",
                  () => release(),
                  { once: true },
                );
                ready();
              }),
          );
        }),
      lockName,
    );
    await tablet.context().setOffline(false);
    try {
      await expect
        .poll(() =>
          tablet.evaluate(
            async (name) =>
              (await navigator.locks.query()).pending?.some(
                (lock) => lock.name === name,
              ),
            lockName,
          ),
        )
        .toBe(true);
      expect((await remote())[0].revision).toBe(2);
    } finally {
      await tablet.evaluate(() =>
        window.dispatchEvent(new Event("plancraft-test-release")),
      );
    }
    await expect.poll(async () => (await remote())[0]?.revision).toBe(3);
    await menu(tablet);
    await btn(tablet, "Waldhütte (Kopie)").click();
    await expect(tablet.locator("dialog")).toHaveCount(0);
    await btn(tablet, "Bauen").click();
    await btn(tablet, "Nächster Layer").click();

    await menu(laptop);
    await btn(laptop, "Waldhütte (Kopie)").click();
    await expect(laptop.locator("dialog")).toHaveCount(0);
    await btn(laptop, "Bauen").click();
    await btn(laptop, "Nächster Layer").click();
    await expect(btn(laptop, "Layer öffnen")).toBeVisible();
    await menu(tablet);
    await expect(btn(tablet, "Waldhütte (Kopie)")).toHaveCount(1);
    expect(await remote()).toHaveLength(1);
    await btn(tablet, "Projekte schließen").click();
    const [{ id, revision }] = await remote();
    const endpoint = `${url}/api/projects/${id}`;
    const saved = await fetch(endpoint, {
      signal: AbortSignal.timeout(5000),
    });
    expect(saved.ok).toBe(true);
    const original = await saved.text();
    const competingWrite = await fetch(endpoint, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "If-Match": `"${revision}"`,
      },
      body: original,
      signal: AbortSignal.timeout(5000),
    });
    expect(competingWrite.ok).toBe(true);
    await btn(tablet, "Layer öffnen").click();
    await expect(
      tablet.getByRole("status", { name: "Speicherstatus" }),
    ).toContainText("Konflikt");
    await expect(btn(tablet, "Layer abschließen")).toBeVisible();
    expect((await remote())[0].revision).toBe(revision + 1);
    await menu(tablet);
    await btn(tablet, "Waldhütte (Kopie)").click();
    await expect(tablet.getByRole("dialog").getByRole("alert")).toContainText(
      "Konflikt",
    );
    await btn(tablet, "Lokal gespeicherten Stand öffnen").click();
    await expect(tablet.locator("dialog")).toHaveCount(0);
    await tablet.context().setOffline(true);
    await menu(tablet);
    await btn(tablet, "Waldhütte (Kopie)").click();
    await expect(tablet.locator("dialog")).toHaveCount(0);
    await btn(tablet, "Bauen").click();
    await btn(tablet, "Nächster Layer").click();
    await expect(btn(tablet, "Layer abschließen")).toBeVisible();
  } finally {
    await Promise.all([laptop.close(), tablet.close()]);
    server.closeAllConnections();
    await close();
  }
});
