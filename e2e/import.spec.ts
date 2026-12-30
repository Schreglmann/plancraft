import { test, expect } from "@playwright/test";
import { join } from "node:path";
const dir = process.env.PLANCRAFT_FIXTURES;
for (const [file, count] of [
  ["smallhouse1.schem", "3.201"],
  ["SimpleHouse.litematic", "78"],
])
  test("import " + file, async ({ page }) => {
    test.skip(!dir, "public examples not configured");
    await page.goto("/");
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const btn = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await expect(btn("Projekte")).toBeVisible({ timeout: 2000 });
    await btn("Projekte").click();
    await page.locator("dialog .project-action").filter({ has: page.getByText("Import", { exact: true }) }).locator("summary").click();
    const input = page.locator("input[type=file]");
    await input.setInputFiles({
      name: "invalid.schem",
      mimeType: "application/octet-stream",
      buffer: Buffer.from([10, 0]),
    });
    await expect(page.getByRole("alert")).toBeVisible();
    await input.setInputFiles(join(dir!, file));
    await expect(page.getByRole("dialog")).toContainText(count + " Blocks");
    await btn("Als neues Projekt importieren").click();
    await expect(
      page.getByRole("heading", { name: file, exact: true }),
    ).toBeVisible();
    await page.screenshot({ path: `artifacts/${file}.png` });
    await btn("Bauen").click();
    await btn("Layer abschließen").click();
    await expect(
      page.getByRole("status", { name: "Speicherstatus" }),
    ).toHaveText("Gespeichert");
    await page.reload();
    await btn("Bauen").click();
    await expect(btn("Layer öffnen")).toBeVisible();
    await btn("Projekte").click();
    await btn("Waldhütte").click();
    await expect(page.getByRole("slider")).toHaveValue("11");
    expect(errors).toEqual([]);
  });

test("empty plan starts on the grid, saves a block and reopens separately", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Projekte").click();
  await page.getByLabel("Projektname").fill("Neubau");
  await btn("Neues Projekt").click();
  await btn("Editor").click();
  await btn("Platzieren").click();
  await btn("Draufsicht").click();
  await page.locator("canvas").click();
  await expect(page.getByTestId("selection")).toContainText("Oak Planks");
  await expect(page.getByRole("status", { name: "Speicherstatus" })).toHaveText(
    "Gespeichert",
  );
  await btn("Projekte").click();
  await btn("Waldhütte").click();
  await btn("Projekte").click();
  await btn("Neubau").click();
  await expect(page.getByRole("slider")).toHaveAttribute("max", "0");
  await expect(page.getByRole("heading", { name: "Neubau" })).toBeVisible();
});

test("portable project restores progress and world height as an independent copy", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Bauen").click();
  await btn("Layer abschließen").click();
  await btn("Projekte").click();
  await page.getByText("Export", { exact: true }).click();
  await expect(btn("JSON herunterladen")).toBeVisible({ timeout: 2000 });
  const download = page.waitForEvent("download");
  await btn("JSON herunterladen").click();
  const f = await download;
  const data = await (
    await import("node:fs/promises")
  ).readFile(await f.path());
  expect(JSON.parse(data.toString()).built.length).toBeGreaterThan(0);
  await page.getByText("Import", { exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "Kopie.plancraft.json",
    mimeType: "application/json",
    buffer: data,
  });
  await btn("Als neues Projekt importieren").click();
  await btn("Bauen").click();
  await expect(btn("Layer öffnen")).toBeVisible();
  await expect(page.locator("output")).toHaveText("Y 64");
  await btn("Layer öffnen").click();
  await btn("Projekte").click();
  await btn("Waldhütte").first().click();
  await btn("Bauen").click();
  await expect(btn("Layer öffnen")).toBeVisible();
});

test("duplicate uses its own draft key", async ({ page }) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Projekte").click();
  await page.locator("dialog .project-secondary > summary").click();
  await btn("Duplizieren").click();
  await expect(
    page.getByRole("heading", { name: "Waldhütte (Kopie)" }),
  ).toBeVisible();
  await btn("Bauen").click();
  await btn("Layer abschließen").click();
  await btn("Projekte").click();
  await btn("Waldhütte").click();
  await btn("Bauen").click();
  await expect(btn("Layer abschließen")).toBeVisible();
});

test("library shows live project thumbnails", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Projekte", exact: true }).click();
  const thumbnail = page.locator("dialog .entry canvas").first();
  await expect(thumbnail).toBeVisible({ timeout: 2000 });
  await expect
    .poll(() =>
      thumbnail.evaluate((el) =>
        (el as HTMLCanvasElement)
          .getContext("2d")!
          .getImageData(0, 0, 64, 64)
          .data.some((x) => x > 0),
      ),
    )
    .toBe(true);
});

test("export cabin as Sponge, then preview the actual download", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Projekte", exact: true }).click();
  await page.getByText("Export", { exact: true }).click();
  const details = page.getByText("Sponge v3 (.schem)", { exact: true });
  await expect(details).toBeVisible({ timeout: 1500 });
  await details.click();
  const exportButton = page.getByRole("button", {
    name: ".schem herunterladen",
  });
  await exportButton.click();
  await expect(page.getByRole("alert")).toContainText("DataVersion");
  await page.getByLabel("Minecraft DataVersion").fill("3700");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    exportButton.click(),
  ]);
  expect(download.suggestedFilename()).toBe("projekt.schem");
  const buffer = await (
    await import("node:fs/promises")
  ).readFile(await download.path());
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "projekt.schem",
      mimeType: "application/octet-stream",
      buffer,
    });
  await expect(page.locator("article")).toContainText("1.047 Blocks");
  await expect(page.locator("article")).toContainText(
    "Sponge v3 · DataVersion 3700",
  );
});
