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
