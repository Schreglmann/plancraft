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
  const { server, close } = app(database, secret, false, undefined, true);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error("port");
  const url = `http://127.0.0.1:${addr.port}`;
  const a = await browser.newPage();
  const b = await browser.newPage();
  const button = (p: Page, name: string) =>
    p.getByRole("button", { name, exact: true });
  async function names(p: Page) {
    return p.locator(".project-list .entry span").allTextContents();
  }
  try {
    await a.addInitScript(() => {
      if (!sessionStorage.getItem("legacy-seeded")) {
        localStorage.setItem("plancraft.sync.key.v1", "fixture-old-key");
        sessionStorage.setItem("legacy-seeded", "1");
      }
    });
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
    await expect(
      a.getByText("Auf allen Geräten weiterbauen", { exact: true }),
    ).toHaveCount(0);
    await expect(a.getByLabel("Sync-Schlüssel")).toHaveCount(0);
    expect(
      await a.evaluate(() => localStorage.getItem("plancraft.sync.key.v1")),
    ).toBeNull();
    await a.context().setExtraHTTPHeaders({ "Remote-User": "fixture-browser" });
    await a.reload();
    await expect
      .poll(async () => {
        const r = await fetch(url + "/api/projects", {
          headers: { Authorization: `Bearer ${secret}` },
        });
        return (await r.json()).map((x: { name: string }) => x.name).sort();
      })
      .toEqual(["Draft Alpha", "Draft Beta", "Draft Gamma"]);
    await b.context().setExtraHTTPHeaders({ "Remote-User": "fixture-browser" });
    await b.reload();
    await button(b, "Projekte").click();
    await button(a, "Projekte").click();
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
