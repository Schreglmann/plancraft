export type Point = { x: number; y: number; z: number };
export type Block = Point & {
  id: string;
  group?: string;
  states: Record<string, string>;
};
export type Plan = Map<string, Block>;
export type Mode = "all" | "below" | "single";
export const key = ({ x, y, z }: Point) => `${x},${y},${z}`;
export const visible = (blocks: Block[], y: number, mode: Mode) =>
  mode === "all"
    ? blocks
    : blocks.filter((b) => (mode === "single" ? b.y === y : b.y <= y));
export function bounds(blocks: Block[]) {
  const min = { x: 0, y: 0, z: 0 },
    max = { ...min };
  if (blocks.length)
    for (const axis of ["x", "y", "z"] as const) {
      min[axis] = max[axis] = blocks[0][axis];
      for (const b of blocks) {
        min[axis] = Math.min(min[axis], b[axis]);
        max[axis] = Math.max(max[axis], b[axis]);
      }
    }
  return { min, max };
}
export function cabin(): Plan {
  const p: Plan = new Map();
  function put(
    x: number,
    y: number,
    z: number,
    name: string,
    states: Block["states"] = {},
  ) {
    const b = { x, y, z, id: "minecraft:" + name, states };
    p.set(key(b), b);
  }
  // Terraced garden and flagstone path
  for (let x = -9; x <= 9; x++)
    for (let z = -7; z <= 9; z++) {
      if (Math.abs(x) + Math.abs(z - 1) > 15) continue;
      put(
        x,
        0,
        z,
        z > 5 && Math.abs(x) <= 1
          ? (x + z) % 3
            ? "andesite"
            : "cobblestone"
          : "grass_block",
      );
      if (Math.abs(x) <= 5 && z >= -4 && z <= 4)
        put(
          x,
          0,
          z,
          Math.abs(x) === 5 || Math.abs(z) === 4
            ? "stone_bricks"
            : "oak_planks",
        );
    }
  for (let x = -5; x <= 5; x++)
    for (let z = -4; z <= 4; z++) {
      if (Math.abs(x) !== 5 && Math.abs(z) !== 4) continue;
      const post = Math.abs(x) === 5 ? z % 4 === 0 : Math.abs(x) === 1;
      for (let y = 1; y <= 5; y++) {
        const window =
          (y === 2 || y === 3) &&
          (Math.abs(x) === 5
            ? Math.abs(z) === 2 || Math.abs(z) === 1
            : Math.abs(x) === 3 || Math.abs(x) === 2);
        put(
          x,
          y,
          z,
          post
            ? "spruce_log"
            : y === 5
              ? "dark_oak_planks"
              : window
                ? "yellow_stained_glass"
                : y === 1
                  ? "stone_bricks"
                  : "white_terracotta",
        );
      }
    }
  for (const z of [-4, 4])
    for (let x = -4; x <= 4; x++)
      for (let y = 6; y <= 10 - Math.abs(x); y++)
        put(
          x,
          y,
          z,
          !x
            ? "spruce_log"
            : Math.abs(x) === 1 && y <= 8
              ? "yellow_stained_glass"
              : "oak_planks",
        );
  for (let y = 1; y <= 2; y++)
    put(0, y, 4, "oak_door", {
      half: y === 1 ? "lower" : "upper",
      facing: "north",
      open: "false",
      hinge: "left",
      powered: "false",
    });
  for (let z = -5; z <= 5; z++)
    for (let x = -6; x <= 6; x++) {
      const y = 11 - Math.abs(x);
      if (x)
        put(
          x,
          y,
          z,
          Math.abs(z) === 5 ? "dark_oak_stairs" : "deepslate_tile_stairs",
          {
            facing: x < 0 ? "east" : "west",
            half: "bottom",
            shape: "straight",
            waterlogged: "false",
          },
        );
      else put(x, y, z, "dark_oak_slab", { type: "bottom" });
      if (x && Math.abs(z) === 5) put(x, y - 1, z, "spruce_planks");
    }
  for (let y = 1; y <= 11; y++)
    for (const z of [-2, -1])
      put(3, y, z, y === 11 ? "stone_bricks" : "bricks");
  for (let x = -4; x <= 4; x++) {
    for (const z of [5, 6]) put(x, 0, z, "spruce_planks");
    if (Math.abs(x) > 1) put(x, 1, 6, "oak_fence");
    put(x, 4, 5, "dark_oak_planks");
    put(x, 4, 6, "spruce_slab", { type: "bottom" });
  }
  for (const x of [-4, 4]) {
    for (let y = 1; y <= 3; y++) put(x, y, 6, "spruce_log");
    put(x > 0 ? 3 : -3, 3, 6, "lantern", { hanging: "true" });
  }
  for (const [x, z, h] of [
    [-8, 1, 9],
    [-6, -5, 7],
    [7, -4, 8],
    [8, 3, 5],
  ]) {
    for (let y = 1; y <= h; y++) {
      const r = y === h ? 0 : y % 2 === 0 && y < h - 2 ? 2 : 1;
      if (y > 1)
        for (let a = -r; a <= r; a++)
          for (let b = -r; b <= r; b++)
            if (Math.abs(a) + Math.abs(b) <= r + 1)
              put(x + a, y, z + b, "spruce_leaves", { persistent: "true" });
      if (y < h) put(x, y, z, "spruce_log");
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 3; i < 8; i++)
      put(i * side, 1, i < 6 ? 7 : 5, "oak_leaves", { persistent: "true" });
    for (const [x, z] of [
      [2, 8],
      [6, 6],
      [7, 2],
      [5, 8],
    ])
      put(x * side, 1, z, x % 2 ? "poppy" : "dandelion");
  }
  return p;
}
