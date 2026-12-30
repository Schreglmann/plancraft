import { Uint8ArrayReader, Uint8ArrayWriter, ZipWriter } from "@zip.js/zip.js";
import { expect, test, type Page } from "@playwright/test";

const dialog = (page: Page) =>
  page.getByRole("dialog", { name: "Lokale Blocktexturen" });
const scene = (page: Page) => page.getByLabel("3D-Bauplan");
const camera = (page: Page) => page.getByLabel("Kamerawinkel");
const button = (page: Page, name: string) =>
  dialog(page).getByRole("button", { name, exact: true });
const jarInput = (page: Page) =>
  dialog(page).getByLabel("Minecraft Java (Client-JAR)");
const snapshot = (page: Page) =>
  scene(page).screenshot({ animations: "disabled" });

async function ready(page: Page) {
  await page.goto("/");
  await expect(scene(page)).toHaveAttribute("data-ready", "true");
  await camera(page).selectOption("iso");
}

test("previews client textures without uploading and keeps them after reload", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const writes: string[] = [];
  page.on("request", (req) => {
    if (req.method() !== "GET") writes.push(req.method());
  });
  await ready(page);
  const original = await snapshot(page);
  const png = Buffer.from(
    await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 16;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#d929ef";
      ctx.fillRect(0, 0, 16, 16);
      return canvas.toDataURL("image/png").split(",")[1];
    }),
    "base64",
  );
  const writer = new ZipWriter(new Uint8ArrayWriter(), {
    useWebWorkers: false,
  });
  await writer.add(
    "assets/minecraft/textures/block/grass_block_top.png",
    new Uint8ArrayReader(new Uint8Array(png)),
  );
  await writer.add(
    "assets/minecraft/models/block/stone.json",
    new Uint8ArrayReader(new Uint8Array(20_000)),
  );
  const jar = {
    name: "client.jar",
    mimeType: "application/java-archive",
    buffer: Buffer.from(await writer.close()),
  };
  await camera(page).selectOption("textures");
  await jarInput(page).setInputFiles(jar);
  await expect(
    dialog(page).getByText("1 passende Textur.", { exact: true }),
  ).toBeVisible();
  await expect(scene(page)).toHaveAttribute("data-local-textures", "0");
  await button(page, "Schließen").click();
  expect((await snapshot(page)).equals(original)).toBe(true);
  await camera(page).selectOption("textures");
  await jarInput(page).setInputFiles(jar);
  await button(page, "Texturen übernehmen").click();
  await expect(scene(page)).toHaveAttribute("data-local-textures", "1");
  await button(page, "Schließen").click();
  const refreshed = await snapshot(page);
  expect(refreshed.equals(original)).toBe(false);
  await page.reload();
  await expect(scene(page)).toHaveAttribute("data-local-textures", "1");
  await camera(page).selectOption("iso");
  expect((await snapshot(page)).equals(refreshed)).toBe(true);
  expect(writes).toEqual([]);
});

test("renders the Waldhütte with the real local Java client archive", async ({
  page,
}) => {
  const client = process.env.PLANCRAFT_CLIENT_JAR;
  test.skip(!client, "local Minecraft client fixture not configured");
  await page.setViewportSize({ width: 1250, height: 920 });
  await ready(page);
  const details = page.getByRole("button", { name: "Details", exact: true });
  if ((await details.getAttribute("aria-pressed")) === "true")
    await details.click();
  await page.getByRole("button", { name: "Vergrößern", exact: true }).click();
  const before = await snapshot(page);
  await camera(page).selectOption("textures");
  await jarInput(page).setInputFiles(client!);
  await expect(
    dialog(page).getByText("137 passende Texturen.", { exact: true }),
  ).toBeVisible({ timeout: 15000 });
  await button(page, "Texturen übernehmen").click();
  await expect(scene(page)).toHaveAttribute("data-local-textures", "137");
  await button(page, "Schließen").click();
  expect((await snapshot(page)).equals(before)).toBe(false);
  await page.screenshot({
    path: "artifacts/Plancraft-Vanilla-Texturen.png",
    animations: "disabled",
  });
});
