import { groupNames } from "./groups";
import { key, type Point, type Plan, type Block } from "./plan";
const compass = ["north", "east", "south", "west"];
const rails = [
  "north_south",
  "east_west",
  "north_east",
  "north_west",
  "south_east",
  "south_west",
];
function orient(b: Block, axis: "x" | "z" | "rotate") {
  const turn = axis === "rotate";
  const direction = (s: string) => {
    const index = compass.indexOf(s);
    return index < 0
      ? s
      : compass[(turn ? index + 1 : (axis === "x" ? 4 : 6) - index) % 4];
  };
  const states: Block["states"] = Object.create(null);
  for (const [name, value] of Object.entries(b.states)) {
    let v = value;
    if (name === "facing") v = direction(value);
    if (name === "axis" && turn && (value === "x" || value === "z"))
      v = value === "x" ? "z" : "x";
    if (name === "orientation" || name === "shape") {
      const parts = value.split("_").map(direction);
      v = parts.join("_");
      if (rails.includes(value) && !rails.includes(v))
        v = parts.reverse().join("_");
    }
    if (
      !turn &&
      (name === "hinge" ||
        name === "shape" ||
        (name === "type" && b.id.endsWith("chest")))
    )
      v = v.replace(
        /(^|_)(left|right)$/,
        (_, p, s) => p + (s === "left" ? "right" : "left"),
      );
    if (name === "rotation" && /^(?:[0-9]|1[0-5])$/.test(value))
      v = String(
        (turn ? +value + 4 : (axis === "x" ? 16 : 24) - Number(value)) % 16,
      );
    states[direction(name)] = v;
  }
  return states;
}
export function selectedBlocks(
  plan: Plan,
  a: Point,
  b: Point,
  onlyGroup?: string,
) {
  return [...plan.values()].filter(
    (p) =>
      (onlyGroup === undefined || p.group === onlyGroup) &&
      p.x >= a.x &&
      p.x <= b.x &&
      p.y >= a.y &&
      p.y <= b.y &&
      p.z >= a.z &&
      p.z <= b.z,
  );
}
export function transform(
  plan: Plan,
  op: string,
  a: Point,
  b: Point,
  axis: unknown,
  delta?: Point,
  onlyGroup?: string,
  name?: string | null,
  exact?: Block[],
) {
  if (a.x > b.x || a.y > b.y || a.z > b.z)
    throw Error("Ecken von klein nach groß eingeben");
  if (op === "mirror_selection" && axis !== "x" && axis !== "z")
    throw Error("X oder Z erwartet");
  const source = exact ?? selectedBlocks(plan, a, b, onlyGroup);
  if (!source.length) throw Error("Keine Blocks im Bereich");
  const next = new Map(plan);
  if (op === "group_selection") {
    for (const p of source) {
      if ((p.group ?? null) === name) continue;
      const q = { ...p };
      if (name) q.group = name;
      else delete q.group;
      next.set(key(q), q);
    }
    groupNames(next.values());
    return next;
  }
  if (op !== "copy_selection") for (const p of source) next.delete(key(p));
  for (const p of source) {
    const q = { ...p };
    if (delta) {
      q.x += delta.x;
      q.y += delta.y;
      q.z += delta.z;
    } else if (op === "rotate_selection") {
      q.x = a.x + b.z - p.z;
      q.z = a.z + p.x - a.x;
      q.states = orient(p, "rotate");
    } else if (axis === "x" || axis === "z") {
      q[axis] = a[axis] + b[axis] - p[axis];
      q.states = orient(p, axis);
    } else throw Error("Transformation ungültig");
    if ([q.x, q.y, q.z].some((n) => Math.abs(n) > 35000000))
      throw Error("Außerhalb des Koordinatenlimits");
    if (next.has(key(q))) throw Error(`Position belegt: ${key(q)}`);
    next.set(key(q), q);
  }
  if (next.size > 50000) throw Error("Maximal 50000 Platzierungen");
  return next;
}
