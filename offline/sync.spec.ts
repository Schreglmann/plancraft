import { test, expect, type Page } from "@playwright/test";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { app } from "../src/server/app";
test("laptop and tablet automatically continue the same project after offline edits", async ({
  browser,
}, testInfo) => {
  const data = await mkdtemp(join(tmpdir(), "plancraft-sync-"));
  const { server, close } = app(join(data, "projects.sqlite"));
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
    const write = (base: number, body: string) =>
      fetch(endpoint, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "If-Match": `"${base}"`,
        },
        body,
        signal: AbortSignal.timeout(5000),
      });
    const competingWrite = await write(
      revision,
      JSON.stringify({
        ...JSON.parse(original),
        origin: { x: 10, y: 0, z: 0 },
      }),
    );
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
    // A decision may not overwrite a third edit made while the message was open.
    await tablet.setViewportSize({ width: 390, height: 844 });
    await tablet.screenshot({
      path: testInfo.outputPath("konflikt-telefon.png"),
      animations: "disabled",
    });
    await tablet.setViewportSize({ width: 1024, height: 768 });
    const newer = JSON.stringify({
      ...JSON.parse(original),
      origin: { x: 20, y: 0, z: 0 },
    });
    expect((await write(revision + 1, newer)).ok).toBe(true);
    await btn(tablet, "Meine Änderungen als Projektstand speichern").click();
    await expect(tablet.getByRole("dialog").getByRole("alert")).toContainText(
      "erneut geändert",
    );
    expect((await remote())[0].revision).toBe(revision + 2);
    expect((await (await fetch(endpoint)).json()).origin.x).toBe(20);
    await btn(tablet, "Serverstand übernehmen").click();
    await expect(tablet.locator("dialog")).toHaveCount(0);
    await btn(tablet, "Bauen").click();
    await btn(tablet, "Nächster Layer").click();
    await expect(btn(tablet, "Layer öffnen")).toBeVisible();

    expect((await write(revision + 2, original)).ok).toBe(true);
    await btn(tablet, "Layer öffnen").click();
    await expect(
      tablet.getByRole("status", { name: "Speicherstatus" }),
    ).toContainText("Konflikt");
    await tablet.reload();
    await expect(tablet.getByRole("dialog").getByRole("alert")).toContainText(
      "Konflikt",
    );
    await btn(tablet, "Meine Änderungen als Projektstand speichern").click();
    await expect(tablet.locator("dialog")).toHaveCount(0);
    expect(await remote()).toMatchObject([{ id, revision: revision + 4 }]);
    await laptop.reload();
    await btn(laptop, "Bauen").click();
    await btn(laptop, "Nächster Layer").click();
    await expect(btn(laptop, "Layer abschließen")).toBeVisible();

    // A revision bump without a content change must not require a decision.
    const shared = await (await fetch(endpoint)).text();
    expect((await write(revision + 4, shared)).ok).toBe(true);
    await btn(laptop, "Layer abschließen").click();
    await expect
      .poll(async () => (await remote())[0]?.revision, { timeout: 5000 })
      .toBe(revision + 6);
  } finally {
    await Promise.all([laptop.close(), tablet.close()]);
    server.closeAllConnections();
    await close();
    await rm(data, { recursive: true, force: true });
  }
});
