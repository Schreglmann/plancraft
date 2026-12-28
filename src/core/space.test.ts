import { expect, it } from "vitest";
import { addZone, analyze, type Zone } from "./space";
it("counts union of dig requests, preserves unknowns and detects planning contradictions", () => {
  const p = { x: -1, y: 0, z: 0 },
    q = { x: 2, y: 0, z: 0 };
  let zones = addZone([], { kind: "dig", min: p, max: q });
  zones = addZone(zones, { kind: "dig", min: p, max: p });
  zones = addZone(zones, { kind: "clear", min: p, max: p });
  const plan = new Map([
    ["-1,0,0", { ...p, id: "minecraft:stone", states: {} }],
  ]);
  expect(analyze(zones, plan)).toMatchObject({
    requested: 4,
    clear: 1,
    conflicts: [p],
    actual: null,
  });
  expect(() => addZone(zones, { kind: "dig", min: q, max: p })).toThrow();
  expect(() =>
    addZone(zones, { kind: "dig", min: p, max: { x: 999, y: 999, z: 999 } }),
  ).toThrow();
  expect(() =>
    addZone(zones, { kind: "stone", min: p, max: q } as unknown as Zone),
  ).toThrow();
});

it("reports observed surface crossing only, not touching or unknown occupancy", async () => {
  const { surfaceHits } = await import("../world/intersection");
  const plan = new Map([
    ["0,0,0", { id: "minecraft:stone", states: {}, x: 0, y: 0, z: 0 }],
  ]);
  const origin = { x: 2, y: 10, z: 2 },
    tile = { map: "world", x: 0, z: 0 };
  const test = (h: number) =>
    surfaceHits(plan, origin, [
      { tile, time: 0, positions: Float32Array.of(0, h, 0, 1, h, 0, 0, h, 1) },
    ]);
  expect(test(10).hits).toEqual([]);
  expect(test(10.5).hits).toEqual([{ x: 0, y: 0, z: 0 }]);
  expect(test(11).hits).toEqual([]);
  expect(surfaceHits(plan, origin, []).hits).toEqual([]);
});
