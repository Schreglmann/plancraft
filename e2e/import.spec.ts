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
  await btn("Leer starten").click();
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
