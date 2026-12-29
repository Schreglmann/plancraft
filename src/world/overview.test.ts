import { expect, it } from "vitest";
import {
  overviewPath,
  overviewTile,
  overviewPoint,
  validateOverview,
} from "./overview";

it("uses 500-block tiles without the PRBM translation, including negative axes", () => {
  expect(overviewTile("world", -1, 500)).toEqual({
    map: "world",
    x: -1,
    z: 1,
    lod: 1,
  });
  expect(overviewTile("world", -500, 499)).toEqual({
    map: "world",
    x: -1,
    z: 0,
    lod: 1,
  });
  expect(overviewTile("world", -501, 0).x).toBe(-2);
  expect(overviewPath({ map: "world", x: -12, z: 0, lod: 1 })).toBe(
    "/maps/world/tiles/1/x-1/2/z0.png",
  );
  expect(
    overviewPoint({ map: "world", x: -1, z: 1, lod: 1 }, 0.75, 0.25),
  ).toEqual({
    x: -125,
    z: 625,
  });
  expect(overviewPoint({ map: "world", x: -1, z: 1, lod: 1 }, 1, 1)).toEqual({
    x: -1,
    z: 999,
  });
  expect(() =>
    overviewPoint({ map: "world", x: 60000, z: 0, lod: 1 }, 0.1, 0),
  ).toThrow();
  expect(() => overviewPath({ map: "outside", x: 1, z: 1, lod: 1 })).toThrow();
});

it("rejects unexpected PNG dimensions before the browser decodes pixels", () => {
  const data = Uint8Array.of(
    137,
    80,
    78,
    71,
    13,
    10,
    26,
    10,
    0,
    0,
    0,
    13,
    73,
    72,
    68,
    82,
    0,
    0,
    1,
    245,
    0,
    0,
    3,
    234,
    8,
    6,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
  );
  expect(() => validateOverview(data)).not.toThrow();
  expect(() => validateOverview(data.slice(0, 20))).toThrow();
  data[19] = 170;
  expect(() => validateOverview(data)).toThrow();
});

it("uses different world spans and paths for each configured overview LOD", () => {
  expect(overviewTile("world", -2501, 12500, 2)).toEqual({
    map: "world",
    x: -2,
    z: 5,
    lod: 2,
  });
  expect(overviewTile("world", -2501, 12500, 3)).toEqual({
    map: "world",
    x: -1,
    z: 1,
    lod: 3,
  });
  const tile = overviewTile("world", -2501, 12500, 3);
  expect(overviewPath(tile)).toBe("/maps/world/tiles/3/x-1/z1.png");
  expect(overviewPoint(tile, 0.75, 0.25)).toEqual({ x: -3125, z: 15625 });
  expect(() => overviewPath({ ...tile, x: -2401 })).toThrow();
});
