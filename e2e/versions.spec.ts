import { test, expect } from "@playwright/test";

test("keeps a named checkpoint after reload and restores independent plan and build progress", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const status = page.getByRole("status", { name: "Speicherstatus" });
  await btn("Bauen").click();
  await btn("Layer abschließen").click();
  await expect(status).toHaveText("Gespeichert");
  await btn("Projekte").click();
  await page.locator("dialog .project-secondary > summary").click();
  await page
    .getByText("Lokale Projektversionen", { exact: true })
    .click({ timeout: 2000 });
  await page.getByLabel("Versionsname").fill("Fundament fertig");
  await btn("Sicherungspunkt speichern").click();
  const row = page
    .getByRole("listitem")
    .filter({ hasText: "Fundament fertig" });
  await expect(row).toBeVisible();
  await btn("Projekte schließen").click();
  await btn("Layer öffnen").click();
  await expect(status).toHaveText("Gespeichert");
  await btn("Bauen").click();
  await btn("Editor").click();
  await btn("Draufsicht").click();
  await btn("Platzieren").click();
  await page.locator("main canvas").click();
  await expect(page.getByRole("slider")).toHaveAttribute("max", "12");
  await expect(status).toHaveText("Gespeichert");
  await page.reload();
  await btn("Projekte").click();
  await page.locator("dialog .project-secondary > summary").click();
  await page.getByText("Lokale Projektversionen", { exact: true }).click();
  await expect(row).toBeVisible();
  await page.screenshot({
    path: "artifacts/Projektversionen.png",
    animations: "disabled",
  });
  await row.getByRole("button", { name: "Als Kopie öffnen" }).click();
  await btn("Details").click();
  await expect(
    page.getByRole("heading", { name: "Waldhütte · Fundament fertig" }),
  ).toBeVisible();
  await btn("Bauen").click();
  await expect(btn("Layer öffnen")).toBeVisible();
  await expect(page.getByRole("slider")).toHaveAttribute("max", "11");
  await btn("Projekte").click();
  await btn("Waldhütte").click();
  await expect(page.getByRole("slider")).toHaveAttribute("max", "12");
  await btn("Bauen").click();
  await expect(btn("Layer abschließen")).toBeVisible();
  await btn("Projekte").click();
  await page.locator("dialog .project-secondary > summary").click();
  await page.getByText("Lokale Projektversionen", { exact: true }).click();
  await row.getByRole("button", { name: "Sicherungspunkt löschen" }).click();
  await btn("Abbrechen").click();
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "Sicherungspunkt löschen" }).click();
  await btn("Endgültig löschen").click();
  await expect(row).toHaveCount(0);
  await expect(btn("Waldhütte · Fundament fertig")).toBeVisible();
});
