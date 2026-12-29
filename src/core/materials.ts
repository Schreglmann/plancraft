import { key, type Block } from "./plan";
import { stackSize } from "./stackSizes";
import { wallItems } from "./wallItems";
export const stamp = (b: Block) =>
  JSON.stringify([key(b), b.id, Object.entries(b.states).sort()]);
export function toggle(done: Set<string>, blocks: Block[]) {
  const next = new Set(done),
    remove = blocks.every((b) => done.has(stamp(b)));
  for (const b of blocks) {
    if (remove) next.delete(stamp(b));
    else next.add(stamp(b));
  }
  return next;
}
export function stacks(count: number, size: number) {
  if (count < size || size === 1) return String(count);
  return (
    `${Math.floor(count / size)} × ${size}` +
    (count % size ? ` + ${count % size}` : "")
  );
}
const isShulker = (id: string) =>
  stackSize(id) === 1 && /^minecraft:(?:[a-z_]+_)?shulker_box$/.test(id);
export type Item = {
  total: number;
  built: number;
  size: number;
  supplied: number;
};
// Explicit Java 26.4.1 two-cell plants with a same-ID item. Crops and seagrass need separate rules.
const doublePlants = new Set([
  "minecraft:large_fern",
  "minecraft:lilac",
  "minecraft:peony",
  "minecraft:pitcher_plant",
  "minecraft:rose_bush",
  "minecraft:small_dripleaf",
  "minecraft:sunflower",
  "minecraft:tall_grass",
]);
function upperPlant(id: string, states: Block["states"]) {
  return states.half === "upper" && doublePlants.has(id);
}

// One placement can require both a block item and a separate water bucket.
export function requirements({ id, states: s }: Block): [string, number][] {
  if (id === "minecraft:piston_head") return [];
  if (id === "minecraft:water" || id === "minecraft:lava")
    return !s.level || s.level === "0" ? [[id + "_bucket", 1]] : [];
  const result: [string, number][] = [];
  if (s.waterlogged === "true" && id !== "minecraft:water_bucket")
    result.push(["minecraft:water_bucket", 1]);
  if (
    (id.endsWith("_door") && s.half === "upper") ||
    (id.endsWith("_bed") && s.part === "head") ||
    upperPlant(id, s)
  )
    return result;
  result.push([
    id === "minecraft:redstone_wire"
      ? "minecraft:redstone"
      : (wallItems.get(id) ?? id),
    id.endsWith("_slab") && s.type === "double" ? 2 : 1,
  ]);
  return result;
}
export function matches(b: Block, id: string) {
  return b.id === id || requirements(b).some(([item]) => item === id);
}
// Keep the pre-alias local storage key for existing wall placements.
export const packKey = (b: Block, id: string) =>
  (wallItems.get(b.id) === id ? b.id : id) + "|" + stamp(b);

export function packedItem(b: Block, serialized: unknown) {
  // Read the legacy mark to preserve v1 JSON validation; current totals and exports ignore it.
  if (serialized === b.id && upperPlant(b.id, b.states)) return b.id;
  const canonical =
    serialized === b.id ? (wallItems.get(b.id) ?? serialized) : serialized;
  return requirements(b).find(([id]) => id === canonical)?.[0];
}
export function supply(
  blocks: Block[],
  done: Set<string>,
  packed: Set<string>,
  id: string,
  check: boolean,
) {
  const next = new Set(packed);
  for (const b of blocks) {
    if (!requirements(b).some(([name]) => name === id) || done.has(stamp(b)))
      continue;
    const k = packKey(b, id);
    if (check) next.add(k);
    else next.delete(k);
  }
  return next;
}
export function materials(
  blocks: Block[],
  done: Set<string>,
  packed?: Set<string>,
) {
  const items = new Map<string, Item>();
  for (const b of blocks)
    for (const [name, n] of requirements(b)) {
      const item = items.get(name) ?? {
        total: 0,
        built: 0,
        supplied: 0,
        size: stackSize(name),
      };
      item.total += n;
      if (done.size && done.has(stamp(b))) item.built += n;
      else if (packed?.size && packed.has(packKey(b, name))) item.supplied += n;
      items.set(name, item);
    }
  return items;
}

export const missing = (item: Item) => item.total - item.built - item.supplied;

export function packing(items: Iterable<[string, Item]>) {
  let slots = 0,
    separate = 0;
  for (const [id, item] of items) {
    const count = missing(item);
    if (isShulker(id)) separate += count;
    else slots += Math.ceil(count / item.size);
  }
  return { slots, boxes: Math.ceil(slots / 27), separate };
}
