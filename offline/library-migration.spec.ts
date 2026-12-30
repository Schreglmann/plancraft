import { test, expect, type Page } from "@playwright/test";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { app } from "../src/server/app";

test("migrates inactive local drafts into the same library on two devices", async ({
  browser,
}) => {
  const secret = randomBytes(32).toString("hex");
  const directory = await mkdtemp(join(tmpdir(), "plancraft-sync-"));
  const database = join(directory, "migration.sqlite");
  const { server, close } = app(database, secret);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error("port");
  const url = `http://127.0.0.1:${addr.port}`;
  const a = await browser.newPage();
  const b = await browser.newPage();
  const button = (p: Page, name: string) =>
    p.getByRole("button", { name, exact: true });
  async function connect(p: Page) {
    if ((await p.locator("dialog").count()) === 0)
      await button(p, "Projekte").click();
    await p.getByText("Auf allen Geräten weiterbauen", { exact: true }).click();
    await p.getByLabel("Sync-Schlüssel").fill(secret);
    await button(p, "Automatisches Speichern einschalten").click();
    await expect(
      p.getByText("Automatisches Speichern aktiv", { exact: true }),
    ).toBeVisible();
  }
  async function names(p: Page) {
    return p.locator(".project-list .entry span").allTextContents();
  }
  try {
    await Promise.all([a.goto(url), b.goto(url)]);
    await button(a, "Projekte").click();
    for (const project of ["Draft Alpha", "Draft Beta", "Draft Gamma"]) {
      await a.getByLabel("Projektname").fill(project);
      await button(a, "Neues Projekt").click();
      await expect(a.locator("dialog")).toHaveCount(0);
      await button(a, "Projekte").click();
    }
    await expect
      .poll(() => names(a))
      .toEqual(["Draft Alpha", "Draft Beta", "Draft Gamma", "Waldhütte"]);
    await connect(a);
    await expect
      .poll(async () => {
        const r = await fetch(url + "/api/projects", {
          headers: { Authorization: `Bearer ${secret}` },
        });
        return (await r.json()).map((x: { name: string }) => x.name).sort();
      })
      .toEqual(["Draft Alpha", "Draft Beta", "Draft Gamma"]);
    await connect(b);
    await expect
      .poll(() => names(b))
      .toEqual(["Draft Alpha", "Draft Beta", "Draft Gamma", "Waldhütte"]);
    expect(await names(a)).toEqual(await names(b));
  } finally {
    await Promise.all([a.close(), b.close()]);
    server.closeAllConnections();
    await close();
    await rm(directory, { recursive: true, force: true });
  }
});
