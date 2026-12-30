import { test, expect } from "@playwright/test";
for (const touch of [false, true])
  test.describe(touch ? "touch" : "mouse", () => {
    test.use({ hasTouch: touch });
    test("edit", async ({ page }) => {
      await page.setViewportSize(
        touch ? { width: 390, height: 844 } : { width: 1400, height: 930 },
      );
      await page.goto("/");
      const btn = (name: string) =>
        page.getByRole("button", { name, exact: true });
      await expect(btn("Editor")).toBeVisible({ timeout: 3000 });
      await btn("Editor").click();
      await btn("Draufsicht").click();
      const canvas = page.locator("canvas"),
        hit = () => (touch ? canvas.tap() : canvas.click());
      await hit();
      await expect(page.getByTestId("selection")).toContainText(
        "Dark Oak Slab",
      );
      await btn("Blockpalette").click();
      await page.getByPlaceholder("Block suchen").fill("glass");
      await btn("Glass").click();
      await hit();
      await expect(page.getByTestId("selection")).toContainText("Glass");
      await expect(page.getByRole("slider")).toHaveValue("12");
      await btn("Entfernen").click();
      await hit();
      await expect(page.getByRole("slider")).toHaveValue("11");
      await btn("Rückgängig").click();
      await expect(page.getByRole("slider")).toHaveAttribute("max", "12");
      await btn("Wiederholen").click();
      await expect(page.getByRole("slider")).toHaveAttribute("max", "11");
      await btn("Auswählen").click();
      await hit();
      await btn("Block übernehmen").click();
      await expect(btn("Platzieren")).toHaveAttribute("aria-pressed", "true");
    });
  });

test("reload restores edits, conflicting windows do not overwrite", async ({
  page,
  context,
}) => {
  await page.goto("/");
  const second = await context.newPage();
  await second.goto("/");
  for (const p of [page, second]) {
    await p.getByRole("button", { name: "Editor", exact: true }).click();
    await p.getByRole("button", { name: "Draufsicht" }).click();
    await p.getByRole("button", { name: "Platzieren" }).click();
    await p.locator("canvas").click();
    await expect(
      p.getByRole("status", { name: "Speicherstatus" }),
    ).toContainText(p === page ? "Gespeichert" : "Konflikt", { timeout: 2500 });
  }
  await page.reload();
  await expect(page.getByRole("slider")).toHaveValue("12");
});

test("range copy is atomic, collision-safe, undoable and persistent", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Editor").click();
  await expect(btn("Bereich bearbeiten")).toBeVisible({ timeout: 1800 });
  await btn("Bereich bearbeiten").click();
  await page.getByLabel("Aktion").selectOption("copy_selection");
  await btn("Anwenden").click();
  await expect(page.getByRole("alert")).toContainText("belegt");
  await page.getByLabel("Versatz Y").fill("12");
  await btn("Anwenden").click();
  const slider = page.getByRole("slider");
  await expect(slider).toHaveAttribute("max", "23");
  await btn("Rückgängig").click();
  await expect(slider).toHaveAttribute("max", "11");
  await btn("Wiederholen").click();
  await expect(slider).toHaveAttribute("max", "23");
  await expect(page.getByText("Gespeichert", { exact: true })).toBeAttached();
  await page.reload();
  await expect(slider).toHaveAttribute("max", "23");
});

test("named groups persist and scope guide totals, progress and CSV", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Editor").click();
  await btn("Bereich bearbeiten").click();
  await expect(
    page.getByLabel("Aktion").locator("option[value=group_selection]"),
  ).toHaveCount(1, { timeout: 1300 });
  await page.getByLabel("Aktion").selectOption("group_selection");
  await page.getByLabel("Bis Y").fill("0");
  await page.getByLabel("Gruppenname").fill("Fundament");
  await btn("Anwenden").click();
  await expect(btn("Rückgängig")).toBeEnabled();
  await btn("Rückgängig").click();
  await btn("Bereich bearbeiten").click();
  await expect(page.getByLabel("Nur Gruppe")).toHaveCount(0);
  await btn("Bereich schließen").click();
  await btn("Wiederholen").click();
  await expect(page.getByRole("status", { name: "Speicherstatus" })).toHaveText(
    "Gespeichert",
  );
  await page.reload();
  await btn("Bauen").click();
  await btn("Bauwerk").click();
  const group = page.getByLabel("Materialgruppe");
  await group.selectOption("Fundament");
  await expect(page.locator(".inventory .item")).toHaveCount(6);
  await expect(
    page.locator(".inventory .item").filter({ hasText: "Spruce Log" }),
  ).toHaveCount(0);
  await btn("Layer abschließen").click();
  await expect(page.locator(".inventory .item b").first()).toHaveText(/^0 \//);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    btn("CSV exportieren").click(),
  ]);
  const csv = await (
    await import("node:fs/promises")
  ).readFile(await download.path(), "utf8");
  expect(csv).toContain("minecraft:grass_block");
  expect(csv).not.toContain("spruce_log");
  await btn("Layer").click();
  await btn("Nächster Layer").click();
  await expect(page.locator(".inventory .item")).toHaveCount(0);
  await group.selectOption("");
  await expect(page.locator(".inventory .item").first()).toBeVisible();
});

test("material swap previews a scoped count and restores all changed cells in one undo", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Editor").click();
  await btn("Bereich bearbeiten").click();
  const action = page.getByLabel("Aktion");
  await expect(action.locator('option[value="replace_blocks"]')).toHaveCount(
    1,
    { timeout: 1500 },
  );
  await action.selectOption("replace_blocks");
  await page.getByLabel("Ausgangsblock").selectOption("minecraft:oak_planks");
  await page.getByLabel("Zielblock").selectOption("minecraft:stone");
  await expect(page.getByTestId("replace-count")).toHaveText(
    "91 Blocks ersetzen",
  );
  await page.getByLabel("Bis Y").fill("0");
  await expect(page.getByTestId("replace-count")).toHaveText(
    "63 Blocks ersetzen",
  );
  await btn("Anwenden").click();
  await btn("Bauen").click();
  const check = (name: string) =>
    page.getByRole("checkbox", { name: name + " eingepackt", exact: true });
  await expect(check("Stone")).toBeVisible();
  await expect(check("Oak Planks")).toHaveCount(0);
  await btn("Editor").click();
  await btn("Rückgängig").click();
  await btn("Bauen").click();
  await expect(check("Oak Planks")).toBeVisible();
  await expect(check("Stone")).toHaveCount(0);
});

test("single placement refuses a 513th block type without breaking project export", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Projekte").click();
  await page.getByText("Import", { exact: true }).click();
  const blocks = Array.from({ length: 512 }, (_, i) => ({
    x: (i % 32) - 16,
    y: 0,
    z: Math.floor(i / 32) - 8,
    id: `test:block_${i}`,
    states: {},
  }));
  await page.locator("input[type=file]").setInputFiles({
    name: "Palette.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "plancraft",
        version: 1,
        name: "Volle Palette",
        built: [],
        blocks,
      }),
    ),
  });
  await btn("Als neues Projekt importieren").click();
  await btn("Editor").click();
  await btn("Draufsicht").click();
  await btn("Platzieren").click();
  await page.locator("canvas").click();
  await expect(page.getByTestId("selection")).toContainText(
    "Maximal 512 Blocktypen",
  );
  await expect(btn("Rückgängig")).toBeDisabled();
  await btn("Projekte").click();
  await page.getByText("Export", { exact: true }).click();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    btn("JSON herunterladen").click(),
  ]);
  const exported = JSON.parse(
    await (
      await import("node:fs/promises")
    ).readFile(await file.path(), "utf8"),
  );
  expect(exported.blocks).toHaveLength(512);
  expect(errors).toEqual([]);
});
