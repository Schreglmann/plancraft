import { test as it, expect } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { app } from "../src/server/app";
it("serves only built assets and guards projects without exposing the database or proxy", async ({
  page,
}) => {
  const key = randomBytes(32).toString("hex");
  const { server, close } = app(":memory:", key);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error("port");
  const url = "http://127.0.0.1:" + addr.port;
  try {
    await page.goto(url);
    await expect(page.locator("canvas")).toHaveAttribute("data-ready", "true");
    await page.getByRole("button", { name: "Projekte", exact: true }).click();
    await expect(
      page.getByRole("status", { name: "Offline-Start" }),
    ).toHaveText("Offline-Start bereit");
    await page
      .locator("input[type=file]")
      .setInputFiles({
        name: "lokal.json",
        mimeType: "application/json",
        buffer: Buffer.from(
          JSON.stringify({
            version: 1,
            format: "plancraft",
            name: "Probe",
            built: [],
            blocks: [{ x: 1, y: 0, z: 0, id: "minecraft:stone", states: {} }],
          }),
        ),
      });
    await expect(page.locator("article")).toContainText("1 Blocks");
    const html = await fetch(url + "/");
    expect(html.status).toBe(200);
    expect(await html.text()).toContain("Plancraft");
    const sw = await fetch(url + "/sw.js");
    expect(sw.headers.get("content-type")).toContain("javascript");
    expect(sw.headers.get("cache-control")).toContain("no-cache");
    for (const path of [
      "/data/plancraft.sqlite",
      "/api/terrain/world/0/0",
      "/src/main.tsx",
      "/.env",
      "/assets/..%2findex.html",
    ])
      expect((await fetch(url + path)).status).toBe(404);
    expect((await fetch(url + "/api/projects")).status).toBe(401);
    expect(
      await (
        await fetch(url + "/api/projects", {
          headers: { authorization: "Bearer " + key },
        })
      ).json(),
    ).toEqual([]);
  } finally {
    await close();
  }
});
