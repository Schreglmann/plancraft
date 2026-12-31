import * as T from "three";
import { type Block, type Plan, key } from "../core/plan";
import { short } from "../core/registry";
import { grassId, isLog } from "./logFaces";
import { defaultPixels, tileSize } from "./defaultPixels";
import {
  grassOverlay,
  grassTop,
  leafIds,
  isTexturedDoor,
  isTexturedTrapdoor,
  textureAssetPath,
  textureSlots,
  type LocalTextures,
} from "./textures";
const slotsByAsset = new Map(
  textureSlots.map((id) => [`minecraft:${textureAssetPath(id)}`, id]),
);
import { vanillaAssetKey } from "./vanillaAssetWire";
const assetKey = (id: string) => vanillaAssetKey(id.split("|")[0]);
const assetId = (id: string) => id.split("|")[0];
// These vanilla models use their full-block counterpart on all faces.
const partialSurfaces = new Map<string, string>(
  [
    ["brick", "bricks"],
    ["cobblestone", "cobblestone"],
    ["deepslate_tile", "deepslate_tiles"],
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

const torchSources = new Map([
  ["minecraft:wall_torch", "minecraft:torch"],
  ["minecraft:soul_wall_torch", "minecraft:soul_torch"],
  ["minecraft:redstone_wall_torch", "minecraft:redstone_torch"],
  ["minecraft:copper_wall_torch", "minecraft:copper_torch"],
]);
export function surfaceMaterialId(id: string) {
  if (id === "minecraft:oak_fence") return "minecraft:oak_planks";
  if (id === "minecraft:spruce_fence" || id === "minecraft:spruce_fence_gate")
    return "minecraft:spruce_planks";
  if (id === "minecraft:water_cauldron") return "minecraft:cauldron";
  if (id === "minecraft:cobblestone_wall") return "minecraft:cobblestone";
  return torchSources.get(id) ?? partialSurfaces.get(id) ?? id;
}

function builtInTile(slot: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = tileSize;
  canvas
    .getContext("2d")!
    .putImageData(new ImageData(defaultPixels(slot), tileSize, tileSize), 0, 0);
  return canvas;
}

function atlas(tiles: HTMLCanvasElement[]) {
  const side = Math.max(...tiles.map((tile) => tile.width));
  const canvas = document.createElement("canvas");
  canvas.width = side * tiles.length;
  canvas.height = side;
  const context = canvas.getContext("2d")!;
  context.imageSmoothingEnabled = false;
  tiles.forEach((tile, i) => context.drawImage(tile, side * i, 0, side, side));
  return canvas;
}
function usesCutout(slot: string) {
  const [id, half] = slot.split("|");
  return (
    isTexturedTrapdoor(id) ||
    isCrossedPlant(id) ||
    (half !== undefined && isTexturedDoor(id)) ||
    leafIds.some((leaf) => leaf === id)
  );
}

export function materialTextureSlots(slot: string): readonly string[] {
  if (assetKey(slot)) {
    const raw = assetId(slot),
      alias = slotsByAsset.get(raw);
    if (alias === grassId) return [...materialTextureSlots(grassId), raw];
    return alias ? [alias, raw] : [raw];
  }
  if (slot === grassId) return [slot, grassTop, grassOverlay, "minecraft:dirt"];
  if (isLog(slot)) return [slot, `${slot}|end`];
  return [slot];
}

// Vanilla Oak Leaves is near-gray (channel spread up to four in 26.4.1).
// Preserve visibly pre-tinted resource packs instead of multiplying them again.
function tintMask(
  image: HTMLCanvasElement,
  [red, green, blue]: [number, number, number],
) {
  const { width, height } = image;
  const pixels = image.getContext("2d")!.getImageData(0, 0, width, height);
  const rgba = pixels.data;
  for (let i = 0; i < rgba.length; i += 4)
    if (
      rgba[i + 3] &&
      Math.max(rgba[i], rgba[i + 1], rgba[i + 2]) -
        Math.min(rgba[i], rgba[i + 1], rgba[i + 2]) >
        4
    )
      return image;
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] *= red / 255;
    rgba[i + 1] *= green / 255;
    rgba[i + 2] *= blue / 255;
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.putImageData(pixels, 0, 0);
  return canvas;
}

function grassTiles(textures: LocalTextures) {
  const overlay = textures.get(grassOverlay);
  const top = textures.get(grassTop);
  const tint: [number, number, number] = [145, 189, 89];
  let base =
    textures.get(grassId) ?? builtInTile(overlay ? "minecraft:dirt" : grassId);
  if (overlay) {
    const side = Math.max(base.width, overlay.width);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = side;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(base, 0, 0, side, side);
    ctx.drawImage(tintMask(overlay, tint), 0, 0, side, side);
    base = canvas;
  }
  return [
    base,
    top ? tintMask(top, tint) : builtInTile(grassTop),
    textures.get("minecraft:dirt") ?? builtInTile("minecraft:dirt"),
  ];
}

export function blockTexture(slot: string, textures: LocalTextures) {
  if (assetKey(slot)) {
    const map = new T.CanvasTexture(vanillaFaceTile(slot, textures));
    map.colorSpace = T.SRGBColorSpace;
    map.magFilter = T.NearestFilter;
    map.minFilter = T.NearestMipmapLinearFilter;
    return map;
  }
  const id = slot.split("|")[0];
  const hasLogFaces = isLog(id);
  const hasGrassFaces = id === grassId;
  const image = hasLogFaces
    ? atlas([
        blockFaceTile(slot, textures),
        blockFaceTile(`${id}|end`, textures),
      ])
    : hasGrassFaces
      ? atlas(grassTiles(textures))
      : blockFaceTile(slot, textures);
  const map = new T.CanvasTexture(image);
  map.colorSpace = T.SRGBColorSpace;
  map.magFilter = T.NearestFilter;
  if (hasLogFaces || hasGrassFaces || usesCutout(slot)) {
    map.minFilter = T.NearestFilter;
    map.generateMipmaps = false; // preserve atlas boundaries and sharp alpha cutouts
  }
  return map;
}
export function blockFaceTile(slot: string, textures: LocalTextures) {
  if (slot === grassId || slot === grassTop)
    return grassTiles(textures)[slot === grassTop ? 1 : 0];
  const image = textures.get(slot);
  if (!image) return builtInTile(slot);
  if (slot === "minecraft:oak_leaves") return tintMask(image, [119, 171, 62]);
  if (slot === "minecraft:spruce_leaves") return tintMask(image, [97, 153, 97]);
  return image;
}
export function vanillaFaceTile(slot: string, textures: LocalTextures) {
  const raw = assetId(slot),
    alias = slotsByAsset.get(raw);
  if (alias === grassId) return blockFaceTile(grassId, textures);
  const base = (alias ? textures.get(alias) : undefined) ?? textures.get(raw);
  if (!base)
    return builtInTile(alias ?? raw.replace("minecraft:block/", "minecraft:"));
  if (!slot.endsWith("|tint")) return base;
  if (raw.endsWith("/spruce_leaves")) return tintMask(base, [97, 153, 97]);
  if (raw.endsWith("/birch_leaves")) return tintMask(base, [128, 167, 85]);
  if (raw.includes("redstone_dust")) return tintMask(base, [156, 0, 0]);
  if (raw.endsWith("/water_still")) return tintMask(base, [68, 120, 214]);
  return tintMask(base, [145, 189, 89]);
}
export function material(id: string, textures: LocalTextures) {
  const vanillaFace = assetKey(id);
  const n = short(id.split("|")[0]),
    map = blockTexture(id, textures);
  const glass = n.includes("glass"),
    water = n === "water" || n === "block/water_still";
  return new T.MeshLambertMaterial({
    map,
    alphaTest: vanillaFace
      ? glass || water
        ? 0.01
        : 0.5
      : usesCutout(id)
        ? 0.5
        : 0,
    transparent: glass || water,
    depthWrite: !water,
    side: isCrossedPlant(id) ? T.DoubleSide : T.FrontSide,
    opacity: water ? 0.48 : glass ? 0.74 : 1,
    emissive:
      n === "lava" || n === "block/lava_still"
        ? 0xc43905
        : n === "lantern"
          ? 0xff8c20
          : n === "yellow_stained_glass"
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
const crossedPlantIds = new Set([
  "minecraft:poppy",
  "minecraft:dandelion",
  "minecraft:oxeye_daisy",
]);
export function isCrossedPlant(id: string) {
  return crossedPlantIds.has(id);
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
  if (
    [
      "minecraft:torch",
      "minecraft:soul_torch",
      "minecraft:redstone_torch",
      "minecraft:copper_torch",
    ].includes(b.id) ||
    torchSources.has(b.id)
  ) {
    const wall = torchSources.has(b.id) || (!!s.facing && s.facing !== "up");
    const [fx, fz] = directions
      .find(([name]) => name === s.facing)
      ?.slice(1) ?? [0, 0];
    const height = wall ? 0.62 : n === "redstone_torch" ? 0.62 : 0.72;
    return [
      [
        wall ? (fx ? 0.12 : 0.13) : 0.13,
        height,
        wall ? (fz ? 0.12 : 0.13) : 0.13,
        wall ? -fx * 0.34 : 0,
        wall ? -0.14 : -0.14,
        wall ? -fz * 0.34 : 0,
      ],
    ];
  }
  if (n === "lantern")
    return [
      [0.48, 0.56, 0.48, 0, 0.01, 0],
      [0.22, 0.25, 0.22, 0, 0.38, 0],
    ];
  if (isCrossedPlant(b.id))
    return [
      [0.86, 0.86, 0.006, 0, -0.07, 0],
      [0.86, 0.86, 0.006, 0, -0.07, 0],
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
