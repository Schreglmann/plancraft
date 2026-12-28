import { key, type Block } from "./plan";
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
export type Item = { total: number; built: number; size: number };
export function materials(blocks: Block[], done: Set<string>) {
  const items = new Map<string, Item>();
  for (const b of blocks) {
    const { id, states: s } = b;
    function add(name: string, n = 1) {
      const size = /(_bed|_bucket)$/.test(name)
        ? 1
        : /(_sign|:bucket)$/.test(name)
          ? 16
          : 64;
      const item = items.get(name) ?? { total: 0, built: 0, size };
      item.total += n;
      if (done.has(stamp(b))) item.built += n;
      items.set(name, item);
    }
    if (id === "minecraft:piston_head") continue;
    if (id === "minecraft:water" || id === "minecraft:lava") {
      if (!s.level || s.level === "0") add(id + "_bucket");
      continue;
    }
    if (s.waterlogged === "true") add("minecraft:water_bucket");
    if (
      (id.endsWith("_door") && s.half === "upper") ||
      (id.endsWith("_bed") && s.part === "head")
    )
      continue;
    add(
      id === "minecraft:redstone_wire" ? "minecraft:redstone" : id,
      id.endsWith("_slab") && s.type === "double" ? 2 : 1,
    );
  }
  return items;
}
