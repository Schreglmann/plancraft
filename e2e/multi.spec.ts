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
  await page.getByText("Import", { exact: true }).click();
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

test("copies exactly the marked cells, with no copy of the cell inside their bounds", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Projekte").tap();
  await page.getByText("Import", { exact: true }).click();
  const blocks = [-3, 0, 3].map((x) => ({
    x,
    y: 0,
    z: 0,
    id: "minecraft:oak_log",
    states: { axis: "x" },
  }));
  await page.locator("input[type=file]").setInputFiles({
    name: "Zellsatz.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "plancraft",
        version: 1,
        name: "Zellsatz",
        blocks,
        built: [],
      }),
    ),
  });
  await btn("Als neues Projekt importieren").tap();
  await btn("Editor").tap();
  await btn("Draufsicht").tap();
  const canvas = page.locator("main canvas");
  const box = (await canvas.boundingBox())!;
  const tap = (x: number) =>
    canvas.tap({
      position: {
        x: box.width / 2 + (x * box.width) / (2 * 15.8 * 0.35),
        y: box.height / 2,
      },
    });
  await tap(-3);
  await btn("Mehrfachauswahl").tap();
  await tap(3);
  await btn("Auswahl bearbeiten").tap({ timeout: 2000 });
  const dlg = page.getByRole("dialog");
  await expect(dlg).toContainText("2 Blocks");
  await expect(page.getByLabel("Von X")).toHaveCount(0);
  await expect(
    page.getByLabel("Aktion").locator("option[value=draw_line]"),
  ).toHaveCount(0);
  await page.getByLabel("Aktion").selectOption("copy_selection");
  await btn("Anwenden").tap();
  await expect(dlg.getByRole("alert")).toContainText("belegt");
  await page.getByLabel("Versatz Y").fill("2");
  await page.screenshot({
    path: "artifacts/Auswahl-bearbeiten.png",
    animations: "disabled",
  });
  await btn("Anwenden").tap();
  await expect(dlg).toHaveCount(0);
  await expect(page.getByRole("slider")).toHaveAttribute("max", "2");
  await expect(page.getByRole("status", { name: "Speicherstatus" })).toHaveText(
    "Gespeichert",
  );
  await btn("Projekte").tap();
  await page.getByText("Export", { exact: true }).click();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    btn("JSON herunterladen").tap(),
  ]);
  const exported = JSON.parse(
    await (
      await import("node:fs/promises")
    ).readFile(await file.path(), "utf8"),
  );
  expect(exported.blocks).toEqual([
    ...blocks,
    ...[blocks[0], blocks[2]].map((b) => ({ ...b, y: 2 })),
  ]);
  await btn("Projekte schließen").tap();
  await btn("Rückgängig").tap();
  await expect(page.getByRole("slider")).toHaveAttribute("max", "0");
});
