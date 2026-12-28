import { it, expect } from "vitest";
import { area, tilePath, decodeTile } from "./tiles";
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
it("reads bounded unindexed v1 position triples and rejects truncated payloads", () => {
  const raw = new Uint8Array(56);
  raw.set([1, 1, 3]);
  raw.set(new TextEncoder().encode("position"), 8);
  raw[17] = 33;
  new DataView(raw.buffer).setFloat32(20, 1.25, true);
  expect(decodeTile(raw.buffer).positions[0]).toBe(1.25);
  expect(() => decodeTile(raw.slice(0, 55).buffer)).toThrow();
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
