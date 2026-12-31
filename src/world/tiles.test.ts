import { it, expect } from "vitest";
import { area, tilePath, decodeTile, terrainCrop } from "./tiles";
import { readFileSync } from "node:fs";
it("selects only intersecting 32-cell tiles, nearest first, with decimal path splitting", () => {
  expect(area("world", 2, 2, 1).map((t) => [t.x, t.z])).toEqual([
    [0, 0],
    [0, -1],
    [-1, 0],
    [-1, -1],
  ]);
  expect(tilePath({ map: "world", x: -123, z: 45 })).toBe(
    "/maps/world/tiles/0/x-1/2/3/z4/5.prbm",
  );
  expect(() => area("../x", 0, 0, 3)).toThrow();
  expect(() => area("world", 0, 0, 1000)).toThrow();
});
it("crops exact radii and preserves radius-zero single-tile bounds", () => {
  expect(terrainCrop(10, 11, 0, 0, 4)).toEqual({
    minX: 5.5,
    maxX: 14.5,
    minZ: 6.5,
    maxZ: 15.5,
  });
  expect(terrainCrop(10, 11, 0, 0, 0)).toEqual({
    minX: 1.5,
    maxX: 33.5,
    minZ: 1.5,
    maxZ: 33.5,
  });
});

it("decodes PRBM material groups and rejects overlapping triangle ranges", () => {
  const raw = new Uint8Array(8 + 12 + 6 * 3 * 4 + 28);
  raw.set([1, 1, 6]);
  raw.set(new TextEncoder().encode("position"), 8);
  raw[17] = 33;
  const v = new DataView(raw.buffer);
  for (let i = 0; i < 18; i++) v.setFloat32(20 + i * 4, i, true);
  let p = 92;
  v.setInt32(p, 3, true);
  v.setInt32(p + 4, 0, true);
  v.setInt32(p + 8, 3, true);
  v.setInt32(p + 12, 8, true);
  v.setInt32(p + 16, 3, true);
  v.setInt32(p + 20, 3, true);
  v.setInt32(p + 24, -1, true);
  const tile = decodeTile(raw.buffer);
  expect(tile.groups).toEqual([
    { material: 3, start: 0, count: 3 },
    { material: 8, start: 3, count: 3 },
  ]);
  v.setInt32(p + 16, 0, true);
  expect(() => decodeTile(raw.buffer)).toThrow();
});
it("reads bounded unindexed v1 position triples and rejects truncated payloads", () => {
  const raw = new Uint8Array(56);
  raw.set([1, 1, 3]);
  raw.set(new TextEncoder().encode("position"), 8);
  raw[17] = 33;
  new DataView(raw.buffer).setFloat32(20, 1.25, true);
  expect(decodeTile(raw.buffer).positions[0]).toBe(1.25);
  expect(() => decodeTile(raw.slice(0, 55).buffer)).toThrow();
});
it("keeps BlueMap's finite per-vertex texture coordinates", () => {
  const raw = new Uint8Array(88);
  raw.set([1, 2, 3]);
  raw.set(new TextEncoder().encode("position"), 8);
  raw[17] = 33;
  raw.set([117, 118, 0, 17], 56);
  const v = new DataView(raw.buffer);
  [0.25, 0.75, 1, 0, 0, 1].forEach((value, i) =>
    v.setFloat32(60 + 4 * i, value, true),
  );
  v.setInt32(84, -1, true);
  expect([...decodeTile(raw.buffer).uv!]).toEqual([0.25, 0.75, 1, 0, 0, 1]);
  v.setFloat32(60, NaN, true);
  expect(decodeTile(raw.buffer).uv).toBeUndefined();
});

const file = process.env.PLANCRAFT_PRBM;
it.skipIf(!file)(
  "decodes an external PRBM v1 sample without committing world data",
  () => {
    const result = decodeTile(Uint8Array.from(readFileSync(file!)).buffer);
    expect(result.positions.length).toBeGreaterThan(0);
    expect(result.positions.length % 9).toBe(0);
  },
);
