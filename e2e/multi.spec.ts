import { test, expect } from "@playwright/test";

test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

test("toggles disjoint cells, protects hidden selections and removes both in one undoable step", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const selected = page.getByRole("status", { name: "Mehrfachauswahl" });
  const hit = page.locator("main canvas");
  await btn("Projekte").tap();
  const blocks = [
    [-3, 0],
    [0, 0],
    [3, 1],
  ].map(([x, y]) => ({ x, y, z: 0, id: "minecraft:stone", states: {} }));
  await page.locator("input[type=file]").setInputFiles({
    name: "Mehrfachtest.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "plancraft",
        version: 1,
        name: "Mehrfachtest",
        blocks,
        built: [],
      }),
    ),
  });
  await btn("Als neues Projekt importieren").tap();
  await btn("Editor").tap();
  await btn("Draufsicht").tap();
  const box = (await hit.boundingBox())!;
  const tap = (x: number) =>
    hit.tap({
      position: {
        x: box.width / 2 + (x * box.width) / (2 * 15.8 * 0.35),
        y: box.height / 2,
      },
    });
  await tap(-3);
  await expect(page.getByTestId("selection")).toContainText(
    "Stone · -3 / 0 / 0",
  );
  await btn("Mehrfachauswahl").tap({ timeout: 2000 });
  await expect(selected).toContainText("1 Block gewählt");
  await tap(3);
  await expect(selected).toContainText("2 Blocks gewählt");
  await tap(0);
  await expect(selected).toContainText("3 Blocks gewählt");
  await tap(0);
  await expect(selected).toContainText("2 Blocks gewählt");
  await btn("Einzeln").tap();
  await expect(selected).toContainText("1 ausgeblendet");
  const remove = btn("Ausgewählte Blocks entfernen");
  await expect(remove).toBeDisabled();
  await btn("Gesamt").tap();
  await expect(remove).toBeEnabled();
  await page.screenshot({
    path: "artifacts/Mehrfachauswahl.png",
    animations: "disabled",
  });
  await remove.tap();
  await expect(selected).toContainText("Blocks antippen");
  await expect(page.getByRole("slider")).toHaveAttribute("max", "0");
  await btn("Rückgängig").tap();
  await expect(page.getByRole("slider")).toHaveAttribute("max", "1");
  await btn("Wiederholen").tap();
  await expect(page.getByRole("slider")).toHaveAttribute("max", "0");
  await btn("Auswählen").tap();
  await tap(0);
  await expect(page.getByTestId("selection")).toContainText(
    "Stone · 0 / 0 / 0",
  );
  await expect(page.getByRole("status", { name: "Speicherstatus" })).toHaveText(
    "Gespeichert",
  );
  await page.reload();
  await expect(page.getByRole("slider")).toHaveAttribute("max", "0");
});
