import { test, expect } from "@playwright/test";
test.use({ hasTouch: true, viewport: { width: 820, height: 1180 } });
test("draw with the active brush, inspect counts, preserve occupied cells and undo the entire stroke", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Projekte").tap();
  await page.getByLabel("Projektname").fill("Neubau");
  await btn("Neues Projekt").tap();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await btn("Editor").tap();
  await btn("Draufsicht").tap();
  await btn("Blockpalette").tap();
  await page.getByPlaceholder("Block suchen").fill("glass");
  await btn("Glass").tap();
  await btn("Bereich bearbeiten").tap();
  const action = page.getByLabel("Aktion");
  await expect(action.locator('[value="draw_line"]')).toHaveCount(1, {
    timeout: 1600,
  });
  const preview = page.getByTestId("drawing");
  const submit = btn("Anwenden");
  await action.selectOption("draw_rectangle");
  await expect(submit).toBeDisabled();
  await page.getByLabel("Bis X").fill("4");
  await page.getByLabel("Bis Z").fill("2");
  await expect(preview).toContainText("12 × Glass");
  await action.selectOption("fill_region");
  await expect(preview).toContainText("15 × Glass");
  await page.getByLabel("Bis Y").fill("2");
  await expect(preview).toContainText("45 × Glass");
  await action.selectOption("create_room");
  await expect(preview).toContainText("42 × Glass");
  await action.selectOption("draw_line");
  await expect(preview).toContainText("5 × Glass");
  await submit.tap();
  const slider = page.getByRole("slider");
  await expect(slider).toHaveAttribute("max", "2");
  await btn("Bereich bearbeiten").tap();
  await action.selectOption("draw_line");
  await expect(page.getByRole("alert")).toContainText("belegt");
  await expect(submit).toBeDisabled();
  await btn("Bereich schließen").tap();
  await btn("Rückgängig").tap();
  await expect(slider).toHaveAttribute("max", "0");
  await btn("Wiederholen").tap();
  await expect(slider).toHaveAttribute("max", "2");
  await expect(page.getByRole("status", { name: "Speicherstatus" })).toHaveText(
    "Gespeichert",
  );
  await page.reload();
  await expect(slider).toHaveAttribute("max", "2");
});

test("switch between a ring, disk, hollow and solid sphere with exact counts", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Editor").tap();
  await btn("Bereich bearbeiten").tap();
  const action = page.getByLabel("Aktion");
  await expect(action.locator('[value="draw_circle"]')).toHaveCount(1, {
    timeout: 1600,
  });
  await action.selectOption("draw_circle");
  await expect(btn("Anwenden")).toBeDisabled();
  for (const [name, value] of Object.entries({
    "Von X": -2,
    "Von Y": 12,
    "Von Z": -2,
    "Bis X": 2,
    "Bis Y": 12,
    "Bis Z": 2,
  }))
    await page.getByLabel(name).fill(String(value));
  const counts = page.getByTestId("drawing");
  const solid = page.getByLabel("Ausführung");
  await expect(counts).toContainText("12 × Oak Planks");
  await solid.selectOption("solid");
  await expect(counts).toContainText("21 × Oak Planks");
  await page.getByLabel("Bis X").fill("1");
  await page.getByLabel("Bis Z").fill("1");
  await expect(counts).toContainText("12 × Oak Planks");
  await solid.selectOption("shell");
  await expect(counts).toContainText("8 × Oak Planks");
  await solid.selectOption("solid");
  await page.getByLabel("Bis X").fill("2");
  await page.getByLabel("Bis Z").fill("2");
  await action.selectOption("draw_sphere");
  await expect(btn("Anwenden")).toBeDisabled();
  await page.getByLabel("Bis Y").fill("16");
  await expect(counts).toContainText("81 × Oak Planks");
  await solid.selectOption("shell");
  await expect(counts).toContainText("54 × Oak Planks");
  await btn("Anwenden").tap();
  const slider = page.getByRole("slider");
  await expect(slider).toHaveAttribute("max", "16");
  await btn("Rückgängig").tap();
  await expect(slider).toHaveAttribute("max", "11");
});
