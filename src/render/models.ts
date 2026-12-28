import * as T from "three";
import { type Block, type Plan, key } from "../core/plan";
import { short, color } from "../core/registry";
// Original, deterministic pixel patterns. No game assets.
export function material(id: string) {
  const n = short(id),
    c = document.createElement("canvas");
  c.width = c.height = 16;
  const g = c.getContext("2d")!;
  g.fillStyle = color(id);
  g.fillRect(0, 0, 16, 16);
  let seed = 42;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const wood = /plank|slab|dark_oak|door/.test(n),
    brick = /brick|tile/.test(n);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const seam =
        (brick && (y % 5 === 0 || (x + Math.floor(y / 5) * 5) % 11 === 0)) ||
        (wood && y % 4 === 0);
      g.fillStyle = seam
        ? "#140e124d"
        : `rgba(${rand() > 0.42 ? "0,0,0" : "255,255,255"},${rand() * (n.includes("leaves") ? 0.32 : 0.13)})`;
      g.fillRect(x, y, wood ? 4 : 1, n.endsWith("log") ? 6 : 1);
    }
  if (n.includes("glass") || n === "oak_door") {
    g.strokeStyle = "#4b3425";
    g.lineWidth = 2;
    g.strokeRect(0, 0, 16, 16);
    g.fillStyle = "#885329";
    g.fillRect(7, 0, 1, 16);
    g.fillRect(0, 7, 16, 1);
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.magFilter = T.NearestFilter;
  const glass = n.includes("glass");
  return new T.MeshLambertMaterial({
    map,
    transparent: glass,
    opacity: glass ? 0.74 : 1,
    emissive: n === "lantern" ? 0xff8c20 : glass ? 0x804212 : 0,
  });
}
// dimensions and offsets from voxel centre
export type Box = [number, number, number, number, number, number];
export function parts(b: Block, plan: Plan): Box[] {
  const n = short(b.id),
    s = b.states;
  if (n.endsWith("_stairs")) {
    const dx = s.facing === "east" ? 1 : s.facing === "west" ? -1 : 0,
      dz = s.facing === "south" ? 1 : s.facing === "north" ? -1 : 0,
      k = s.half === "top" ? -1 : 1;
    return [
      [1, 0.5, 1, 0, -0.25 * k, 0],
      [dx ? 0.5 : 1, 0.5, dz ? 0.5 : 1, 0.25 * dx, 0.25 * k, 0.25 * dz],
    ];
  }
  if (n.endsWith("_slab") && s.type !== "double")
    return [[1, 0.5, 1, 0, s.type === "top" ? 0.25 : -0.25, 0]];
  if (n === "oak_door") return [[1, 1, 0.19, 0, 0, 0.4]];
  if (n === "lantern")
    return [
      [0.48, 0.56, 0.48, 0, 0.01, 0],
      [0.22, 0.25, 0.22, 0, 0.38, 0],
    ];
  if (n === "oak_fence") {
    const boxes: Box[] = [[0.27, 1, 0.27, 0, 0, 0]];
    for (const a of [-1, 1])
      for (const axis of ["x", "z"] as const) {
        const neighbor = plan.get(key({ ...b, [axis]: b[axis] + a }));
        if (neighbor && !neighbor.id.includes("leaves"))
          for (const y of [-0.08, 0.27])
            boxes.push(
              axis === "x"
                ? [0.5, 0.16, 0.15, 0.25 * a, y, 0]
                : [0.15, 0.16, 0.5, 0, y, 0.25 * a],
            );
      }
    return boxes;
  }
  if (n === "poppy" || n === "dandelion")
    return [
      [0.37, 0.32, 0.37, 0, 0.04, 0],
      [0.1, 0.4, 0.1, 0, -0.3, 0],
    ];
  return [[1, 1, 1, 0, 0, 0]];
}
