import {
  MAX_BLOCK_TYPES,
  MAX_PLACEMENTS,
  validBlockSpec,
  withinInteger,
} from "./limits";
import { replacements, compatibleKeys } from "./registry";
import { roundMask } from "./round";
import { groupName } from "./groups";
import { transform, selectedBlocks } from "./selection";
import { MAX_EDITOR_SELECTION } from "./edit";
import { bounds, key, type Block, type Point, type Plan } from "./plan";
function xyz(t: unknown): Point {
  if (
    !Array.isArray(t) ||
    t.length !== 3 ||
    ![t[0], t[1], t[2]].every((n) => withinInteger(n))
  )
    throw Error("XYZ erwartet");
  return { x: t[0], y: t[1], z: t[2] };
}
function selectionScope(
  plan: Plan,
  o: { from?: unknown; to?: unknown; cells?: unknown; onlyGroup?: unknown },
) {
  if (o.cells === undefined)
    return { min: xyz(o.from), max: xyz(o.to), exact: undefined };
  if ([o.from, o.to, o.onlyGroup].some((value) => value !== undefined))
    throw Error(
      "Entweder Einzelzellen oder Bereich mit optionaler Gruppe wählen",
    );
  if (
    !Array.isArray(o.cells) ||
    !o.cells.length ||
    o.cells.length > MAX_EDITOR_SELECTION
  )
    throw Error(`Zwischen 1 und ${MAX_EDITOR_SELECTION} Einzelzellen erwartet`);
  const coords = new Set<string>(),
    exact: Block[] = [];
  for (const cell of o.cells) {
    const k = key(xyz(cell));
    if (coords.has(k)) throw Error(`Einzelzelle doppelt: ${k}`);
    const block = plan.get(k);
    if (!block) throw Error(`Einzelzelle unbesetzt: ${k}`);
    coords.add(k);
    exact.push(block);
  }
  return { ...bounds(exact), exact };
}
export function applyOps(input: Plan, ops: unknown) {
  if (!Array.isArray(ops) || ops.length > 10000)
    throw Error("Erwartet: bis zu 10000 Operationen");
  let plan = new Map(input);
  let budget = 1000000;
  for (const o of ops) {
    const { op, id, states = {} } = o;
    if (
      [
        "group_selection",
        "rotate_selection",
        "mirror_selection",
        "move_selection",
        "copy_selection",
      ].includes(op)
    ) {
      if ((budget -= plan.size) < 0) throw Error("Zu viele Transformationen");
      const { min, max, exact } = selectionScope(plan, o);
      plan = transform(
        plan,
        op,
        min,
        max,
        o.axis,
        op === "copy_selection" || op === "move_selection"
          ? xyz(o.delta)
          : undefined,
        o.onlyGroup === undefined ? undefined : groupName(o.onlyGroup),
        op === "group_selection" && o.name !== null ? groupName(o.name) : null,
        exact,
      );
      continue;
    }
    if (op === "replace_blocks") {
      if ((budget -= plan.size) < 0) throw Error("Zu viele Transformationen");
      if (!replacements(o.source).includes(id) || o.states !== undefined)
        throw Error("Kein kompatibler Materialtausch");
      const group =
        o.onlyGroup === undefined ? undefined : groupName(o.onlyGroup);
      const { min, max, exact } = selectionScope(plan, o);
      const found = (exact ?? selectedBlocks(plan, min, max, group)).filter(
        (b) => b.id === o.source,
      );
      if (!found.length) throw Error("Keine passenden Blocks im Bereich");
      for (const b of found) {
        if (!compatibleKeys(id, b.states))
          throw Error("Nicht unterstützte Block States");
        plan.set(key(b), { ...b, id });
      }
      if (new Set([...plan.values()].map((b) => b.id)).size > MAX_BLOCK_TYPES)
        throw Error(`Maximal ${MAX_BLOCK_TYPES} Blocktypen`);
      continue;
    }
    if (o.cells !== undefined)
      throw Error("Einzelzellen werden für diese Aktion nicht unterstützt");
    if (op === "remove_block") {
      plan.delete(key(xyz(o.at)));
      continue;
    }
    if (
      ![
        "place_block",
        "create_room",
        "create_tunnel",
        "fill_region",
        "draw_line",
        "draw_rectangle",
        "draw_circle",
        "draw_sphere",
      ].includes(op)
    )
      throw Error("Unbekannte Operation");
    if (!validBlockSpec({ id, states })) throw Error("Ungültiger Block");
    const a = xyz(op === "place_block" ? o.at : o.from),
      b = op === "place_block" ? a : xyz(o.to);
    const put = (x: number, y: number, z: number) => {
      const k = key({ x, y, z });
      if (plan.has(k) && o.replace !== true)
        throw Error(`Position belegt: ${k}`);
      plan.set(k, { x, y, z, id, states });
      if (plan.size > MAX_PLACEMENTS)
        throw Error(`Maximal ${MAX_PLACEMENTS} Platzierungen`);
    };
    if (op === "draw_line") {
      const steps = Math.max(
        Math.abs(b.x - a.x),
        Math.abs(b.y - a.y),
        Math.abs(b.z - a.z),
      );
      if ((budget -= steps + 1) < 0) throw Error("Volumen zu groß");
      // Interpolate on the dominant axis; exact half steps always round toward +∞.
      const at = (start: number, end: number, i: number) =>
        start + Math.floor(((end - start) * i + steps / 2) / (steps || 1));
      for (let i = 0; i <= steps; i++)
        put(at(a.x, b.x, i), at(a.y, b.y, i), at(a.z, b.z, i));
      continue;
    }
    const dx = b.x - a.x + 1,
      dy = b.y - a.y + 1,
      dz = b.z - a.z + 1;
    if (Math.min(dx, dy, dz) < 1 || (budget -= dx * dy * dz) < 0)
      throw Error("Reihenfolge oder Volumen ungültig");
    if (
      op === "draw_rectangle" &&
      [dx, dy, dz].filter((n) => n === 1).length !== 1
    )
      throw Error("Rechteck: Eine Ebene wählen (genau eine Achse gleich)");
    if (op === "create_room" && Math.min(dx, dy, dz) < 3)
      throw Error("Raum zu klein");
    if (
      op === "create_tunnel" &&
      (dy < 3 || (o.axis === "x" ? dz < 3 : o.axis === "z" ? dx < 3 : true))
    )
      throw Error("Tunnelprofil oder Achse ungültig");
    const inside =
      op === "draw_circle" || op === "draw_sphere"
        ? roundMask(op, a, b, o.solid)
        : null;
    for (let y = a.y; y <= b.y; y++)
      for (let z = a.z; z <= b.z; z++)
        for (let x = a.x; x <= b.x; x++) {
          if (inside && !inside(x, y, z)) continue;
          const wallX = x === a.x || x === b.x,
            wallZ = z === a.z || z === b.z,
            cap = y === a.y || y === b.y;
          if (op === "create_room" && !wallX && !wallZ && !cap) continue;
          if (
            op === "create_tunnel" &&
            !cap &&
            !(o.axis === "x" ? wallZ : wallX)
          )
            continue;
          if (
            op === "draw_rectangle" &&
            !(dx > 1 && wallX) &&
            !(dy > 1 && cap) &&
            !(dz > 1 && wallZ)
          )
            continue;
          put(x, y, z);
        }
  }
  if (new Set([...plan.values()].map((b) => b.id)).size > MAX_BLOCK_TYPES)
    throw Error(`Maximal ${MAX_BLOCK_TYPES} Blocktypen`);
  return plan;
}
