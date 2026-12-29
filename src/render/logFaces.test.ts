import { expect, it } from "vitest";
import { logAxis, logGeometry } from "./logFaces";

it("binds end-grain atlas UVs only to the two exact normals along the log axis", () => {
  for (const [axis, component] of [
    ["x", 0],
    ["y", 1],
    ["z", 2],
  ] as const) {
    const geometry = logGeometry(axis);
    const normals = geometry.getAttribute("normal");
    const uv = geometry.getAttribute("uv");
    let ends = 0;
    for (let i = 0; i < normals.count; i++) {
      const n = [normals.getX(i), normals.getY(i), normals.getZ(i)];
      expect(n.every(Number.isInteger)).toBe(true);
      expect(n.reduce((sum, part) => sum + Math.abs(part), 0)).toBe(1);
      const cap = Math.abs(n[component]) === 1;
      expect(uv.getX(i) > 0.5).toBe(cap);
      if (cap) ends++;
    }
    expect(ends).toBe(8);
    geometry.dispose();
  }
  expect(logAxis("minecraft:spruce_log", "x")).toBe("x");
  expect(logAxis("minecraft:oak_log", "bad")).toBe("y");
  expect(logAxis("mod:oak_log", "z")).toBeUndefined();
});
