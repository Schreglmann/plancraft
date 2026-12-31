import { describe, expect, it } from "vitest";
import { bakeVanillaGeometry, vanillaChest } from "./vanillaGeometry";

describe("vanilla block geometry", () => {
  it("uses native entity atlases for single and double chest parts", () => {
    const chest = vanillaChest("minecraft:chest", {
      facing: "west",
      type: "left",
    })!;
    const batches = bakeVanillaGeometry(chest.model);
    expect([...batches.keys()]).toEqual(["minecraft:entity/chest/normal_left"]);
    expect(batches.values().next().value!.attributes.uv.count).toBeGreaterThan(
      48,
    );
    expect(vanillaChest("custom:chest", {})).toBeUndefined();
  });
  it("keeps independent face textures and explicit cropped UVs", () => {
    const result = bakeVanillaGeometry({
      elements: [
        {
          from: [0, 0, 0],
          to: [16, 8, 16],
          faces: {
            up: {
              texture: "minecraft:block/grass_block_top",
              uv: [4, 2, 12, 14],
            },
            north: { texture: "minecraft:block/dirt" },
          },
        },
      ],
    });
    expect([...result.keys()]).toEqual([
      "minecraft:block/grass_block_top",
      "minecraft:block/dirt",
    ]);
    const north = result.get("minecraft:block/dirt")!;
    expect([...north.attributes.uv.array]).toEqual([
      0, 0.5, 0, 0, 1, 0.5, 1, 0,
    ]);
    expect([
      ...result.get("minecraft:block/grass_block_top")!.attributes.uv.array,
    ]).toEqual([0.25, 0.875, 0.25, 0.125, 0.75, 0.875, 0.75, 0.125]);
    expect(north.attributes.normal.getZ(0)).toBeCloseTo(-1);
  });
  it("rotates the north face clockwise to east for a 90 degree variant", () => {
    const result = bakeVanillaGeometry({
      y: 90,
      elements: [
        {
          from: [0, 0, 0],
          to: [16, 16, 16],
          faces: { north: { texture: "minecraft:block/furnace_front" } },
        },
      ],
    });
    const face = result.get("minecraft:block/furnace_front")!;
    expect(face.attributes.position.getX(0)).toBeCloseTo(0.5);
    expect(face.attributes.normal.getX(0)).toBeCloseTo(1);
  });
});
