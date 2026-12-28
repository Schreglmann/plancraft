import { test, expect, type Page } from "@playwright/test";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { app } from "../src/server/app";
test("two isolated profiles exchange plans and do not silently overwrite a stale revision", async ({
  browser,
}) => {
  const secret = randomBytes(32).toString("hex");
  const { server, close } = app(":memory:", secret);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error("port");
  const url = "http://127.0.0.1:" + addr.port;
  const a = await browser.newPage();
  const b = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const btn = (p: Page, name: string) =>
    p.getByRole("button", { name, exact: true });
  async function connect(p: Page) {
    await btn(p, "Projekte").click();
    const summary = p.getByText("Geräteabgleich", { exact: true });
    await expect(summary).toBeVisible({ timeout: 1600 });
    await summary.click();
    await expect(p.getByLabel("Sync-Schlüssel")).toHaveValue("");
    await p.getByLabel("Sync-Schlüssel").fill(secret);
    await btn(p, "Verbinden").click();
    await expect(p.getByText("Verbunden", { exact: true })).toBeVisible();
  }
  try {
    const writes: string[] = [];
    for (const p of [a, b]) {
      p.on("request", (r) => {
        if (["POST", "PUT"].includes(r.method())) writes.push(r.method());
      });
      await p.goto(url);
    }
    await btn(a, "Bauen").click();
    await btn(a, "Layer abschließen").click();
    await connect(a);
    expect(writes).toEqual([]);
    await btn(a, "Als Serverprojekt anlegen").click();
    await expect(a.getByText("Gesendet · Revision 1")).toBeVisible();
    await btn(a, "Projekte schließen").click();
    await a.reload();
    await a
      .context()
      .addCookies([{ url, name: "pc_test_proxy", value: "access" }]);
    const cookie = a.waitForRequest((r) => r.url().endsWith("/api/projects"));
    await connect(a);
    const r = await cookie;
    expect(await r.headerValue("cookie")).toContain("pc_test_proxy=access");
    await connect(b);
    await b.screenshot({ path: "artifacts/Sync.png", animations: "disabled" });
    await b.getByRole("button", { name: /Waldhütte.*Revision 1/ }).click();
    await expect(b.locator("dialog")).toHaveCount(0);
    await btn(b, "Bauen").click();
    await expect(btn(b, "Layer öffnen")).toBeVisible();
    await btn(b, "Nächster Layer").click();
    await btn(b, "Layer abschließen").click();
    await connect(b);
    await btn(b, "Serverstand aktualisieren").click();
    await expect(b.getByText("Gesendet · Revision 2")).toBeVisible();
    await expect(
      a.getByText("Lokale Basis · Revision 1", { exact: false }),
    ).toBeVisible();
    await btn(a, "Serverstand aktualisieren").click();
    await expect(a.getByRole("alert")).toContainText("Konflikt");
    await expect(
      a.getByText("Lokale Basis · Revision 1", { exact: false }),
    ).toBeVisible();
    await a
      .getByRole("button", { name: /Waldhütte.*Revision 2/ })
      .click({ timeout: 3000 });
    await expect(a.locator("dialog")).toHaveCount(0);
    await btn(a, "Bauen").click();
    await btn(a, "Nächster Layer").click();
    await expect(btn(a, "Layer öffnen")).toBeVisible();
    expect(writes).toEqual(["POST", "PUT", "PUT"]);
  } finally {
    await a.close();
    await b.close();
    await close();
  }
});
