import * as T from "three";
import { type Block, type Plan, key } from "../core/plan";
import { short, color } from "../core/registry";
import { isLog } from "./logFaces";
import {
  isTexturedDoor,
  isTexturedTrapdoor,
  type LocalTextures,
} from "./textures";
// These vanilla models use their full-block counterpart on all faces.
const partialSurfaces = new Map<string, string>(
  [
    ["brick", "bricks"],
    ["cobblestone", "cobblestone"],
    ["dark_oak", "dark_oak_planks"],
    ["oak", "oak_planks"],
    ["spruce", "spruce_planks"],
    ["stone", "stone"],
    ["stone_brick", "stone_bricks"],
  ].flatMap(([variant, base]) =>
    ["slab", "stairs"].map(
      (part) => [`minecraft:${variant}_${part}`, `minecraft:${base}`] as const,
    ),
  ),
);

export function surfaceMaterialId(id: string) {
  return partialSurfaces.get(id) ?? id;
}

// Original, deterministic pixel patterns by default. Local overrides are passed explicitly.
function procedural(id: string) {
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
  return c;
}
function usesCutout(slot: string) {
  const [id, half] = slot.split("|");
  return isTexturedTrapdoor(id) || (half !== undefined && isTexturedDoor(id));
}

export function blockTexture(slot: string, textures: LocalTextures) {
  const id = slot.split("|")[0];
  let image = textures.get(slot) ?? procedural(id);
  const log = isLog(id);
  if (log) {
    const end = textures.get(`${id}|end`) ?? procedural(id);
    const side = Math.max(image.width, end.width);
    const atlas = document.createElement("canvas");
    atlas.width = side * 2;
    atlas.height = side;
    const context = atlas.getContext("2d")!;
    context.imageSmoothingEnabled = false;
    context.drawImage(image, 0, 0, side, side);
    context.drawImage(end, side, 0, side, side);
    image = atlas;
  }
  const map = new T.CanvasTexture(image);
  map.colorSpace = T.SRGBColorSpace;
  map.magFilter = T.NearestFilter;
  if (log || usesCutout(slot)) {
    map.minFilter = T.NearestFilter;
    map.generateMipmaps = false; // preserve atlas boundaries and sharp alpha cutouts
  }
  return map;
}
export function material(id: string, textures: LocalTextures) {
  const n = short(id.split("|")[0]),
    map = blockTexture(id, textures);
  const glass = n.includes("glass"),
    water = n === "water";
  return new T.MeshLambertMaterial({
    map,
    alphaTest: usesCutout(id) ? 0.5 : 0,
    transparent: glass || water,
    depthWrite: !water,
    opacity: water ? 0.48 : glass ? 0.74 : 1,
    emissive:
      n === "lava"
        ? 0xc43905
        : n === "lantern"
          ? 0xff8c20
          : glass
            ? 0x804212
            : 0,
  });
}
// dimensions and offsets from voxel centre
export type Box = [number, number, number, number, number, number];
const directions = [
  ["north", 0, -1],
  ["east", 1, 0],
  ["south", 0, 1],
  ["west", -1, 0],
] as const;
// Work in sixteenths, with the origin at the bottom north-west corner.
function box(
  x: number,
  y: number,
  z: number,
  X: number,
  Y: number,
  Z: number,
): Box {
  return [
    (X - x) / 16,
    (Y - y) / 16,
    (Z - z) / 16,
    (X + x - 16) / 32,
    (Y + y - 16) / 32,
    (Z + z - 16) / 32,
  ];
}
function connections(b: Block, plan: Plan, n: string): Box[] {
  const s = b.states,
    wall = n.endsWith("_wall"),
    fence = n.endsWith("_fence");
  const radius = wall ? (s.up === "false" ? 0 : 4) : fence ? 2 : 1;
  const result: Box[] =
    wall && s.up === "false"
      ? []
      : [box(8 - radius, 0, 8 - radius, 8 + radius, 16, 8 + radius)];
  for (const [name, x, z] of directions) {
    const state = s[name];
    if (state === "false" || state === "none") continue;
    if (state === undefined) {
      const other = plan.get(key({ x: b.x + x, y: b.y, z: b.z + z }));
      if (
        !other ||
        /leaves|flower|poppy|dandelion|water|lava|lantern|_door|_trapdoor/.test(
          other.id,
        )
      )
        continue;
    }
    function arm(y: number, h: number, r: number) {
      const length = (8 - radius) / 16;
      result.push([
        x ? length : r / 8,
        h / 16,
        z ? length : r / 8,
        (x * (8 + radius)) / 32,
        (y + h / 2 - 8) / 16,
        (z * (8 + radius)) / 32,
      ]);
    }
    if (fence) {
      arm(6, 3, 1);
      arm(12, 3, 1);
    } else arm(0, wall && state !== "tall" ? 14 : 16, wall ? 3 : 1);
  }
  return result.length ? result : [box(4, 0, 4, 12, 16, 12)];
}
function actuator(
  n: string,
  s: Block["states"],
  dx: number,
  dz: number,
): Box[] {
  const dy = s.facing === "up" ? 1 : s.facing === "down" ? -1 : 0;
  if (dy) {
    dx = 0;
    dz = 0;
  }
  // Slabs along the facing axis, back (-8) to front (+8).
  function band(from: number, to: number, width: number): Box {
    const t = (from + to) / 32,
      u = (to - from) / 16,
      w = width / 16;
    return [dx ? u : w, dy ? u : w, dz ? u : w, dx * t, dy * t, dz * t];
  }
  if (n === "observer") return [band(-8, 7, 16), band(7, 8, 11)];
  if (n === "piston_head") return [band(-8, 4, 4), band(4, 8, 16)];
  return s.extended === "true"
    ? [band(-8, 4, 16), band(4, 8, 4)]
    : [band(-8, 4, 16), band(4, 5, 14), band(5, 8, 16)];
}
function track(shape: string): Box[] {
  const ascent = directions.find(([name]) => shape === "ascending_" + name);
  const bars: Box[] = [];
  if (ascent) {
    const [, dx, dz] = ascent;
    for (let i = 0; i < 4; i++)
      for (const r of [-0.3125, 0.3125]) {
        const t = (i - 1.5) / 4;
        bars.push([
          dx ? 0.25 : 0.125,
          0.125,
          dz ? 0.25 : 0.125,
          dx ? t * dx : r,
          t,
          dz ? t * dz : r,
        ]);
      }
    return bars;
  }
  if (shape === "north_south" || shape === "east_west") {
    const ns = shape === "north_south";
    for (const t of [-0.3125, 0.3125])
      bars.push(
        ns
          ? [0.125, 0.125, 1, t, -0.4375, 0]
          : [1, 0.125, 0.125, 0, -0.4375, t],
      );
    for (const t of [-0.375, 0, 0.375])
      bars.push(
        ns
          ? [1, 0.0625, 0.125, 0, -0.46875, t]
          : [0.125, 0.0625, 1, t, -0.46875, 0],
      );
    return bars;
  }
  const x = shape.includes("east") ? 1 : -1,
    z = shape.includes("north") ? -1 : 1;
  // Right-angle guides with continuous inner and outer tracks.
  for (const t of [-0.3125, 0.3125]) {
    bars.push(
      [0.5 - t, 0.125, 0.125, (x * (0.5 + t)) / 2, -0.4375, z * t],
      [0.125, 0.125, 0.5 - t, x * t, -0.4375, (z * (0.5 + t)) / 2],
    );
  }
  return bars;
}
export function parts(b: Block, plan: Plan): Box[] {
  const n = short(b.id),
    s = b.states;
  const [, dx, dz] =
    directions.find(([name]) => name === s.facing) ?? directions[0];
  if (n === "water" || n === "lava") {
    const level = Number(s.level),
      height =
        plan.get(key({ ...b, y: b.y + 1 }))?.id === b.id
          ? 1
          : (8 - (/^[1-7]$/.test(s.level) ? level : 0)) / 9;
    return [[1, height, 1, 0, (height - 1) / 2, 0]];
  }
  if (n === "redstone_wire") {
    const wire: Box[] = [box(6, 0, 6, 10, 1, 10)];
    for (const [name, x, z] of directions) {
      if (!["side", "up"].includes(s[name])) continue;
      wire.push([
        x ? 0.375 : 0.1875,
        1 / 16,
        z ? 0.375 : 0.1875,
        x * 0.3125,
        -15 / 32,
        z * 0.3125,
      ]);
      if (s[name] === "up")
        wire.push([
          x ? 1 / 16 : 3 / 16,
          1,
          z ? 1 / 16 : 3 / 16,
          (x * 15) / 32,
          0,
          (z * 15) / 32,
        ]);
    }
    return wire;
  }
  if (n === "comparator" || n === "repeater") {
    const base: Box = box(0, 0, 0, 16, 2, 16);
    function torch(t: number, side: number, h = 6): Box {
      return [
        2 / 16,
        h / 16,
        2 / 16,
        (dx * t + dz * side) / 16,
        (h / 2 - 6) / 16,
        (dz * t - dx * side) / 16,
      ];
    }
    if (n === "comparator")
      return [
        base,
        torch(4, -3),
        torch(4, 3),
        torch(-5, 0, s.mode === "subtract" ? 6 : 4),
      ];
    const delay = /^[1-4]$/.test(s.delay) ? Number(s.delay) : 1;
    return [base, torch(-5, 0), torch(2 * delay - 2, 0)];
  }
  if (["piston", "sticky_piston", "observer", "piston_head"].includes(n))
    return actuator(n, s, dx, dz);
  if (n === "rail" || n.endsWith("_rail"))
    return track(s.shape ?? "north_south");
  if (n.endsWith("_stairs")) {
    const k = s.half === "top" ? -1 : 1,
      shape = s.shape ?? "straight",
      left = shape.endsWith("_left") ? 1 : -1;
    const boxes: Box[] = [[1, 0.5, 1, 0, -0.25 * k, 0]];
    if (!shape.startsWith("outer_"))
      boxes.push([
        dx ? 0.5 : 1,
        0.5,
        dz ? 0.5 : 1,
        0.25 * dx,
        0.25 * k,
        0.25 * dz,
      ]);
    if (shape.startsWith("inner_") || shape.startsWith("outer_")) {
      const sign = shape.startsWith("outer_") ? 1 : -1;
      boxes.push([
        0.5,
        0.5,
        0.5,
        (sign * dx + left * dz) / 4,
        k / 4,
        (sign * dz - left * dx) / 4,
      ]);
    }
    return boxes;
  }
  if (n.endsWith("_slab") && s.type !== "double")
    return [[1, 0.5, 1, 0, s.type === "top" ? 0.25 : -0.25, 0]];
  if (n.endsWith("_door") || n.endsWith("_trapdoor")) {
    const trap = n.endsWith("_trapdoor"),
      open = s.open === "true",
      side = s.hinge === "right" ? -1 : 1;
    if (trap && !open)
      return [[1, 3 / 16, 1, 0, ((s.half === "top" ? 1 : -1) * 13) / 32, 0]];
    const x = open && !trap ? dz * side : -dx,
      z = open && !trap ? -dx * side : -dz;
    return [
      [x ? 3 / 16 : 1, 1, z ? 3 / 16 : 1, (x * 13) / 32, 0, (z * 13) / 32],
    ];
  }
  if (/(_fence|_wall|_pane)$/.test(n) || n === "iron_bars")
    return connections(b, plan, n);
  if (n === "chest" || n === "trapped_chest" || n === "ender_chest")
    return [
      box(1, 0, 1, 15, 10, 15),
      box(1, 10, 1, 15, 14, 15),
      [
        dx ? 1 / 16 : 2 / 16,
        4 / 16,
        dz ? 1 / 16 : 2 / 16,
        (dx * 15) / 32,
        2 / 16,
        (dz * 15) / 32,
      ],
    ];
  if (n === "hopper") {
    const down = !s.facing || s.facing === "down";
    return [
      box(0, 10, 0, 16, 16, 2),
      box(0, 10, 14, 16, 16, 16),
      box(0, 10, 2, 2, 16, 14),
      box(14, 10, 2, 16, 16, 14),
      box(0, 8, 0, 16, 10, 16),
      box(4, 4, 4, 12, 8, 12),
      down
        ? box(6, 0, 6, 10, 4, 10)
        : [0.25, 0.25, 0.25, dx * 0.375, -0.125, dz * 0.375],
    ];
  }
  if (n === "lantern")
    return [
      [0.48, 0.56, 0.48, 0, 0.01, 0],
      [0.22, 0.25, 0.22, 0, 0.38, 0],
    ];
  if (n === "poppy" || n === "dandelion")
    return [
      [0.37, 0.32, 0.37, 0, 0.04, 0],
      [0.1, 0.4, 0.1, 0, -0.3, 0],
    ];
  return [[1, 1, 1, 0, 0, 0]];
}

export function layers(b: Block, plan: Plan, flat: boolean) {
  const result: { id: string; boxes: Box[] }[] = [
    { id: b.id, boxes: flat ? [[0.955, 0.1, 0.955, 0, 0, 0]] : parts(b, plan) },
  ];
  if (!flat && b.states.waterlogged === "true" && b.id !== "minecraft:water")
    result.push({
      id: "minecraft:water",
      boxes: [[0.99, 8 / 9, 0.99, 0, -1 / 18, 0]],
    });
  return result;
}
