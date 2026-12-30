import { test, expect } from "@playwright/test";

test("estimates only current shortages and flags recipes that are not covered", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Projekte").click();
  await page.getByText("Import", { exact: true }).click();
  const blocks = [
    { x: 0, id: "minecraft:hopper", group: "Lager" },
    { x: 1, id: "minecraft:oak_slab", group: "Lager" },
    { x: 2, id: "minecraft:glass", group: "Lager" },
    { x: 3, id: "minecraft:stone_bricks", group: "Fremd" },
  ].map((b) => ({
    ...b,
    y: 0,
    z: 0,
    states: b.x === 1 ? { type: "double" } : {},
  }));
  await page.locator("input[type=file]").setInputFiles({
    name: "Rezepte.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "plancraft",
        version: 1,
        name: "Rezepte",
        blocks,
        built: [],
      }),
    ),
  });
  await btn("Als neues Projekt importieren").click();
  await btn("Bauen").click();
  await btn("Details").click();
  await page.getByLabel("Materialgruppe").selectOption("Lager");
  await page
    .getByText("Rohmaterial-Schätzung", { exact: true })
    .click({ timeout: 2000 });
  const result = page.getByRole("region", { name: "Rohmaterial-Schätzung" });
  await expect(result).toContainText("Java 26.4.1");
  await expect(result).toContainText("5 × Iron Ingot");
  await expect(result).toContainText("3 × Oak Log");
  await expect(result).toContainText("1 × Glass");
  await expect(result).toContainText("1 ohne ausgewertetes Rezept");
  await expect(result).not.toContainText("Stone");
  await page.screenshot({
    path: "artifacts/Rohmaterial.png",
    animations: "disabled",
  });
  await page
    .getByRole("checkbox", { name: "Hopper eingepackt", exact: true })
    .click();
  await expect(result).not.toContainText("Iron Ingot");
  await expect(result).toContainText("1 × Oak Log");
  await page
    .getByRole("checkbox", { name: "Oak Slab eingepackt", exact: true })
    .click();
  await page
    .getByRole("checkbox", { name: "Glass eingepackt", exact: true })
    .click();
  await expect(result).toContainText("Keine Fehlmengen.");
});
