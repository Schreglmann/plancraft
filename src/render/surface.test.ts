import { expect, it } from "vitest";
import { exposed } from "./surface";
import type { Block } from "../core/plan";
const cube: Block[] = Array.from({ length: 27 }, (_, i) => ({
  x: (i % 3) - 1,
  y: Math.floor(i / 9) - 1,
  z: (Math.floor(i / 3) % 3) - 1,
  id: "minecraft:stone",
  states: {},
}));
it("culls only behind six visible opaque neighbors", () => {
  expect(exposed(cube)).toHaveLength(26);
  expect(exposed(cube)).not.toContain(cube[13]);
  for (const i of [4, 10, 12, 14, 16, 22]) {
    expect(exposed(cube.filter((_, idx) => idx !== i))).toContain(cube[13]);
    for (const id of [
      "minecraft:glass",
      "minecraft:oak_slab",
      "minecraft:water",
      "custom:stone",
    ])
      expect(
        exposed(cube.map((b, idx) => (idx === i ? { ...b, id } : b))),
      ).toContain(cube[13]);
  }
});

it("never lets a local model serve as a full opaque neighbor", () => {
  expect(exposed(cube, new Set(["minecraft:stone"]))).toContain(cube[13]);
});
