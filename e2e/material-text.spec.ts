import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("updates packing capacity and downloads only missing items for the material scope", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Projekte").click();
  await page.getByText("Import", { exact: true }).click();
  const ids = [
    ...Array(27).fill("water"),
    "oak_slab",
    "blue_shulker_box",
    ...Array(65).fill("stone"),
    ...Array(9).fill("white_banner"),
    ...Array(8).fill("white_wall_banner"),
  ];
  const blocks = ids.map((id, x) => ({
    id: "minecraft:" + id,
    x: x % 10,
    y: 0,
    z: Math.floor(x / 10),
    states:
      id === "oak_slab"
        ? { type: "double" }
        : id === "white_wall_banner"
          ? { facing: "north" }
          : {},
    group: "Lager",
  }));
  blocks.push({
    id: "minecraft:bricks",
    x: 0,
    y: 0,
    z: 15,
    states: {},
    group: "Fremd",
  });
  await page.locator("input[type=file]").setInputFiles({
    name: "Materialprobe.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "plancraft",
        version: 1,
        name: "Materialprobe",
        blocks,
        built: [],
      }),
    ),
  });
  await btn("Als neues Projekt importieren").click();
  await btn("Bauen").click();
  await btn("Details").click();
  await page.getByLabel("Materialgruppe").selectOption("Lager");
  const packing = page.getByRole("status", { name: "Packbedarf" });
  await expect(packing).toContainText("32 Slots · 2 Shulker Boxes", {
    timeout: 2000,
  });
  await expect(packing).toContainText("1 Shulker Box separat");
  await page
    .getByRole("checkbox", { name: "Water Bucket eingepackt", exact: true })
    .click();
  await expect(packing).toContainText("5 Slots · 1 Shulker Box");
  await page.screenshot({
    path: "artifacts/Packbedarf.png",
    animations: "disabled",
  });
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    btn("Text exportieren").click(),
  ]);
  const text = await readFile(await file.path(), "utf8");
  expect(file.suggestedFilename()).toBe("layer-fehlmengen.txt");
  expect(text).toContain("Gruppe: Lager");
  expect(text).toContain("65 × Stone (1 × 64 + 1)");
  expect(text).toContain("2 × Oak Slab");
  expect(text).toContain("17 × White Banner (1 × 16 + 1)");
  expect(text).not.toContain("white_wall_banner");
  expect(text).toContain("1 × Blue Shulker Box");
  expect(text).toContain("5 Slots · 1 Shulker Box");
  expect(text).not.toContain("Water Bucket");
  expect(text).not.toContain("Bricks");
});
test("charges a tall plant to its lower layer only and ignores obsolete upper packing marks", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Projekte").click();
  await page.getByText("Import", { exact: true }).click();
  const id = "minecraft:sunflower";
  const blocks = ["lower", "upper"].map((half, y) => ({
    id,
    x: 0,
    y,
    z: 0,
    states: { half },
  }));
  await page.locator("input[type=file]").setInputFiles({
    name: "Pflanzenprobe.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "plancraft",
        version: 1,
        name: "Pflanzenprobe",
        blocks,
        packed: [[1, id]],
        built: [],
      }),
    ),
  });
  await btn("Als neues Projekt importieren").click();
  await btn("Bauen").click();
  const packing = page.getByRole("status", { name: "Packbedarf" });
  if (!(await packing.isVisible())) await btn("Details").click();
  const check = page.getByRole("checkbox", {
    name: "Sunflower eingepackt",
    exact: true,
  });
  await expect(check).not.toBeChecked();
  await expect(packing).toContainText("1 Slot · 1 Shulker Box");
  await btn("Nächster Layer").click();
  await expect(check).toHaveCount(0);
  await expect(packing).toContainText("0 Slots");
  await btn("Bauwerk").click();
  await expect(check).not.toBeChecked();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    btn("Text exportieren").click(),
  ]);
  expect(await readFile(await file.path(), "utf8")).toContain(
    "1 × Sunflower [minecraft:sunflower]",
  );
});
