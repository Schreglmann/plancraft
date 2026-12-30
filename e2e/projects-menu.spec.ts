import { expect, test } from "@playwright/test";

test("projects menu keeps projects and creation first, with one progressive Import and Export path", async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Projekte", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("heading", { name: "Projekte", exact: true }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Waldhütte", exact: true }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Neues Projekt", exact: true }),
  ).toBeVisible();
  await expect(dialog.getByText("Import", { exact: true })).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: /JSON exportieren/ }),
  ).toHaveCount(0);
  await expect(
    dialog.getByRole("button", { name: "Duplizieren", exact: true }),
  ).toHaveCount(0);
  await expect(dialog.getByLabel("Plancraft-Version")).toBeVisible();
  await page.screenshot({
    path: "artifacts/projects-menu-tablet.png",
    animations: "disabled",
  });
  const initialHeight = await dialog.evaluate((el) => el.scrollHeight);
  const initialClientHeight = await dialog.evaluate((el) => el.clientHeight);
  expect(initialHeight).toBeLessThanOrEqual(initialClientHeight + 1);

  await dialog
    .locator(".project-action > summary")
    .filter({ hasText: "Import" })
    .click();
  await expect(dialog.getByLabel(/Datei wählen/)).toBeVisible();
  await expect(dialog.getByText("Import", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Projekte schließen" }).click();
});

test("Export and secondary project actions disclose their workflows without duplicating primary choices", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/");
  await page.getByRole("button", { name: "Projekte", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog
    .locator(".project-action > summary")
    .filter({ hasText: "Export" })
    .click();
  await expect(
    dialog.getByRole("button", { name: "JSON herunterladen", exact: true }),
  ).toBeVisible();
  await expect(
    dialog.getByText("Sponge v3 (.schem)", { exact: true }),
  ).toBeVisible();
  await dialog.getByText("Sponge v3 (.schem)", { exact: true }).click();
  await expect(dialog.getByLabel("Minecraft DataVersion")).toBeVisible();
  await dialog.getByText("Sponge v3 (.schem)", { exact: true }).click();
  await dialog.locator(".project-secondary > summary").click();
  await expect(
    dialog.getByRole("button", { name: "Duplizieren", exact: true }),
  ).toBeVisible();
  await expect(
    dialog.getByText("Lokale Projektversionen", { exact: true }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Projekte schließen" }).click();
});

test("menu stays compact in tablet portrait and landscape", async ({
  page,
}) => {
  await page.goto("/");
  for (const viewport of [
    { width: 768, height: 1024 },
    { width: 1024, height: 768 },
  ]) {
    await page.setViewportSize(viewport);
    await page.getByRole("button", { name: "Projekte", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("button", { name: "Neues Projekt", exact: true }),
    ).toBeVisible();
    const metrics = await dialog.evaluate((el) => ({
      top: el.getBoundingClientRect().top,
      bottom: el.getBoundingClientRect().bottom,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
    }));
    expect(metrics.top).toBeGreaterThanOrEqual(0);
    expect(metrics.bottom).toBeLessThanOrEqual(viewport.height);
    expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.clientHeight + 1);
    await dialog.getByRole("button", { name: "Projekte schließen" }).click();
  }
});
