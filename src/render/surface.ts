import { key, type Block } from "../core/plan";

// Conservative: unregistered models, glass, partial shapes and liquids never hide neighbors.
const solid = new Set(
  [
    "stone",
    "stone_bricks",
    "bricks",
    "andesite",
    "cobblestone",
    "grass_block",
    "white_terracotta",
    "spruce_log",
    "oak_log",
    "spruce_planks",
    "oak_planks",
    "dark_oak_planks",
  ].map((n) => "minecraft:" + n),
);
export function exposed(
  shown: Block[],
  overrides?: { has(id: string): boolean },
) {
  // Build from the active slice, never the source map: hiding a layer must reopen its floor.
  const opaque = new Set<string>();
  for (const b of shown)
    if (
      solid.has(b.id) &&
      !overrides?.has(b.id) &&
      b.states.waterlogged !== "true"
    )
      opaque.add(key(b));
  if (opaque.size < 6) return shown;
  return shown.filter(
    ({ x, y, z }) =>
      !(
        opaque.has(`${x},${y + 1},${z}`) &&
        opaque.has(`${x},${y - 1},${z}`) &&
        opaque.has(`${x - 1},${y},${z}`) &&
        opaque.has(`${x + 1},${y},${z}`) &&
        opaque.has(`${x},${y},${z - 1}`) &&
        opaque.has(`${x},${y},${z + 1}`)
      ),
  );
}
