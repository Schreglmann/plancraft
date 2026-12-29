import { BoxGeometry } from "three";
import { expect, test } from "vitest";
import { partialBoxGeometry } from "./partialUv";

test("preserves the full box layout when the voxel extent is not cropped", () => {
  const actual = partialBoxGeometry([1, 1, 1, 0, 0, 0]);
  const full = new BoxGeometry();
  for (const name of ["uv", "position", "normal"])
    expect(actual.getAttribute(name).array).toEqual(
      full.getAttribute(name).array,
    );
});

test("crops a north-east stair quadrant on axes appropriate to each face", () => {
  const geo = partialBoxGeometry([0.5, 0.5, 0.5, 0.25, 0.25, -0.25]);
  const uv = geo.getAttribute("uv");
  const expected = [
    [0.5, 1, 0.5, 1], // East
    [0, 0.5, 0.5, 1], // West
    [0.5, 1, 0.5, 1], // Up
    [0.5, 1, 0, 0.5], // Down
    [0.5, 1, 0.5, 1], // South
    [0, 0.5, 0.5, 1], // North
  ];
  expect(expected).toEqual(
    geo.groups.map((_, face) => {
      const indexes = Array.from({ length: 4 }, (_, i) => face * 4 + i);
      const us = indexes.map((i) => uv.getX(i));
      const vs = indexes.map((i) => uv.getY(i));
      return [
        Math.min(...us),
        Math.max(...us),
        Math.min(...vs),
        Math.max(...vs),
      ];
    }),
  );
});
