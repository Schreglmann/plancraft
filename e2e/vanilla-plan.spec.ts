import { expect, test } from "@playwright/test";

test("renders a vanilla model outside the earlier block allowlist in the plan", async ({
  page,
}) => {
  await page.route("**/api/textures/models", (route) =>
    route.fulfill({
      json: {
        version: 1,
        blockstates: [
          [
            "minecraft:furnace",
            JSON.stringify({
              variants: {
                "facing=east": { model: "minecraft:block/furnace", y: 90 },
              },
            }),
          ],
        ],
        models: [
          [
            "minecraft:block/furnace",
            JSON.stringify({
              textures: {
                front: "block/furnace_front",
                side: "block/furnace_side",
              },
              elements: [
                {
                  from: [0, 0, 0],
                  to: [16, 16, 16],
                  faces: {
                    north: { texture: "#front" },
                    south: { texture: "#side" },
                  },
                },
              ],
            }),
          ],
        ],
      },
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Projekte", exact: true }).click();
  await page.getByText("Import", { exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "Ofen.plancraft.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "plancraft",
        version: 1,
        name: "Ofen",
        built: [],
        blocks: [
          {
            x: 0,
            y: 0,
            z: 0,
            id: "minecraft:furnace",
            states: { facing: "east" },
          },
        ],
      }),
    ),
  });
  await page
    .getByRole("button", { name: "Als neues Projekt importieren" })
    .click();
  await expect(page.getByLabel("3D-Bauplan")).toHaveAttribute(
    "data-original-plan-models",
    "1",
  );
});
