import { test, expect } from "@playwright/test";
test.use({ hasTouch: true, viewport: { width: 820, height: 1180 } });
test("draw with the active brush, inspect counts, preserve occupied cells and undo the entire stroke", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Projekte").tap();
  await page.getByLabel("Projektname").fill("Neubau");
  await btn("Leer starten").tap();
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
