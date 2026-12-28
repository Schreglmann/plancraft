import { it, expect } from "vitest";
import { schematic } from "./schem";
import { convert } from "./convert";
import { decode } from "./nbt";
import { cabin, key, type Plan } from "../core/plan";
import type { Portable } from "./project";
const d: Portable = { name: "House", plan: cabin(), done: new Set() };
it("roundtrips placements through gzip Sponge v3 with local offset, not world origin", async () => {
  const bytes = await schematic(
    { ...d, origin: { x: -200, y: 40, z: 340 } },
    3700,
  );
  expect([...bytes.slice(0, 2)]).toEqual([31, 139]);
  const root = await decode(bytes);
  expect(root.Schematic).toBeDefined();
  const bp = convert(root);
  expect(bp.version).toBe(3);
  expect(bp.dataVersion).toBe(3700);
  expect(bp.plan).toEqual(d.plan);
});
it("encodes multi-byte palette values in X/Z/Y order with gaps and negatives", async () => {
  const plan: Plan = new Map();
  for (let i = 0; i < 140; i++) {
    const b = {
      x: i - 30,
      y: (i % 2) - 1,
      z: i % 3,
      id: "custom:tile",
      states: { offset: String(i) },
    };
    plan.set(key(b), b);
  }
  expect(
    convert(await decode(await schematic({ ...d, plan }, 3200))).plan,
  ).toEqual(plan);
});
it("rejects unknown versions, entities, empty and huge plans before generating output", async () => {
  await expect(schematic(d, NaN)).rejects.toThrow(/DataVersion/);
  await expect(schematic({ ...d, plan: new Map() }, 3100)).rejects.toThrow();
  const { plan, ...source } = convert(await decode(await schematic(d, 3100)));
  source.regions[0].blockEntities.push({});
  await expect(schematic({ ...d, source }, 3100)).rejects.toThrow(
    /Block Entities/,
  );
  const far = { x: 30000, y: 9, z: 20, id: "minecraft:stone", states: {} };
  plan.set(key(far), far);
  await expect(schematic({ ...d, plan }, 3100)).rejects.toThrow(/Volumen/);
});

it("allows the Sponge default block entity when no extra data exists", async () => {
  const block = {
    x: 2,
    y: 0,
    z: 0,
    id: "minecraft:chest",
    states: { facing: "west" },
  };
  const plan = new Map([[key(block), block]]);
  const bp = convert(await decode(await schematic({ ...d, plan }, 3700)));
  expect(bp.plan).toEqual(plan);
  expect(bp.regions[0].blockEntities).toEqual([]);
});
