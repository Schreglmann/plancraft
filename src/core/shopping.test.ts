import { it, expect } from "vitest";
import { materials, stamp, supply, matches } from "./materials";
import { key } from "./plan";
import { parseProject, serialize } from "../io/project";
const id = "minecraft:oak_slab",
  water = "minecraft:water_bucket";
const a = {
    id,
    x: 0,
    y: 0,
    z: 0,
    states: { waterlogged: "true", type: "bottom" },
  },
  b = { ...a, y: 1, states: { type: "double", waterlogged: "false" } };
const done = new Set<string>();
it("checks a layer independently, handles double slabs and waterlogging, avoids double counting built items", () => {
  const one = supply([a], done, new Set(), id, true);
  expect(materials([a, b], done, one).get(id)).toMatchObject({
    total: 3,
    supplied: 1,
    built: 0,
  });
  expect(materials([a], done, one).get(water)?.supplied).toBe(0);
  const both = supply([a, b], done, one, id, true);
  expect(materials([a, b], new Set([stamp(a)]), both).get(id)).toMatchObject({
    total: 3,
    supplied: 2,
    built: 1,
  });
  expect(supply([b], done, both, id, false)).toEqual(one);
  expect(matches(a, water)).toBe(true);
  expect(
    matches({ ...a, id: "minecraft:redstone_wire" }, "minecraft:redstone"),
  ).toBe(true);
});
it("roundtrips only current checked supplies and fails closed on invalid items or indices", () => {
  const packed = supply([a, b], done, new Set(), id, true);
  const doc = serialize({
    plan: new Map([[key(a), a]]),
    done,
    name: "Probe",
    packed,
  });
  expect(parseProject(doc).packed).toEqual(
    supply([a], done, new Set(), id, true),
  );
  for (const pair of [
    [1, id],
    [0, "minecraft:stone"],
    [-1, id],
    [0, null],
  ])
    expect(() =>
      parseProject(JSON.stringify({ ...JSON.parse(doc), packed: [pair] })),
    ).toThrow();
});

it("does not duplicate a water requirement for a nonstandard waterlogged bucket placement", () => {
  const block = { ...a, id: water };
  const packed = supply([block], done, new Set(), water, true);
  expect(
    parseProject(
      serialize({
        plan: new Map([[key(block), block]]),
        name: "Probe",
        packed,
        done,
      }),
    ).packed,
  ).toEqual(packed);
});
