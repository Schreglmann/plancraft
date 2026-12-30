import { test, expect } from "@playwright/test";

test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

test("searches favourites and keeps most recent brush choices across drafts and reloads", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const search = page.getByRole("searchbox", { name: "Block suchen" });
  await btn("Editor").tap();
  await btn("Blockpalette").tap();
  await search.fill("glass");
  await expect(btn("Glass als Favorit")).toBeVisible({ timeout: 2000 });
  await btn("Glass als Favorit").tap();
  await expect(btn("Glass als Favorit")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await btn("Favoriten").tap();
  await expect(btn("Glass")).toBeVisible();
  await expect(btn("Glass Pane")).toHaveCount(0);
  await btn("Glass").tap();
  await btn("Blockpalette").tap();
  await search.fill("stone");
  await btn("Stone").tap();
  await btn("Blockpalette").tap();
  await btn("Zuletzt").tap();
  const entries = page.locator(".palette .item");
  await expect(entries).toHaveText(["Stone", "Glass"]);
  await btn("Glass").tap();
  await btn("Projekte").tap();
  await page.getByLabel("Projektname").fill("Andere Palette");
  await btn("Neues Projekt").tap();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await btn("Editor").tap();
  await btn("Blockpalette").tap();
  await btn("Zuletzt").tap();
  await expect(entries).toHaveText(["Glass", "Stone"]);
  await btn("Favoriten").tap();
  await expect(entries).toHaveText(["Glass"]);
  await page.screenshot({
    path: "artifacts/Palette-Favoriten.png",
    animations: "disabled",
  });
  await btn("Glass als Favorit").tap();
  await expect(entries).toHaveCount(0);
  await expect(page.getByText("Keine Favoriten")).toBeVisible();
});
