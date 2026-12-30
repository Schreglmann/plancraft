import { test, expect } from "@playwright/test";

test("refits the current plan after moving the cabin, reopening and undo", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const hit = async (x: number) => {
    await btn("Einpassen").click();
    await page.locator("main canvas").click();
    await expect(page.getByTestId("selection")).toContainText(
      `Dark Oak Slab · ${x} / 11 / 1`,
      { timeout: 1700 },
    );
    await btn("Auswahl aufheben").click();
  };
  await btn("Editor").click();
  await btn("Draufsicht").click();
  await btn("Bereich bearbeiten").click();
  await page.getByLabel("Aktion").selectOption("move_selection");
  await page.getByLabel("Versatz X").fill("165");
  await btn("Anwenden").click();
  await hit(165);
  await btn("Rückgängig").click();
  await hit(0);
  await btn("Wiederholen").click();
  await expect(page.getByRole("status", { name: "Speicherstatus" })).toHaveText(
    "Gespeichert",
  );
  await page.reload();
  await btn("Draufsicht").click();
  await hit(165);
});

test("elevations pick the nearest face from each Minecraft direction", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const angle = page.getByRole("combobox", { name: "Kamerawinkel" });
  await expect(angle).toBeVisible({ timeout: 1500 });
  const sides = [
    ["south", 0, 2],
    ["north", 0, -2],
    ["west", -2, 0],
    ["east", 2, 0],
  ] as const;
  const blocks = sides.map(([, x, z]) => ({
    id: "minecraft:stone",
    states: {},
    x,
    y: 0,
    z,
  }));
  await btn("Projekte").click();
  await page.getByText("Import", { exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "axes.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        version: 1,
        format: "plancraft",
        name: "Achsen",
        blocks,
        built: [],
      }),
    ),
  });
  await btn("Als neues Projekt importieren").click();
  await expect(
    page.getByRole("heading", { name: "Achsen", exact: true }),
  ).toBeVisible();
  for (const [view, x, z] of sides) {
    await angle.selectOption(view);
    await page.locator("main canvas").click();
    await expect(page.getByTestId("selection")).toContainText(
      `Stone · ${x} / 0 / ${z}`,
    );
    await btn("Auswahl aufheben").click();
  }
  await btn("Draufsicht").click();
  await expect(angle).toHaveValue("top");
  await angle.selectOption("iso");
  await expect(btn("Draufsicht")).toHaveAttribute("aria-pressed", "false");
});

test("fit expands the orthographic viewport to pick both cabins 165 blocks apart", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 900 });
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Editor").click();
  await btn("Draufsicht").click();
  await btn("Bereich bearbeiten").click();
  await page.getByLabel("Aktion").selectOption("copy_selection");
  await page.getByLabel("Versatz X").fill("165");
  await btn("Anwenden").click();
  const canvas = page.locator("main canvas");
  const box = (await canvas.boundingBox())!;
  const hit = async (fraction: number) =>
    canvas.click({ position: { x: box.width * fraction, y: box.height / 2 } });

  await btn("Einpassen").click();
  for (const [fraction, pattern] of [
    [0.21, /· -?[0-4] \/ \d+ \/ 1/],
    [0.79, /· 16[1-9] \/ \d+ \/ 1/],
  ] as const) {
    await hit(fraction);
    await expect(page.getByTestId("selection")).toContainText(pattern);
    await btn("Auswahl aufheben").click();
  }
});
