import {
  MAX_BLOCK_TYPES,
  MAX_PLACEMENTS,
  validBlockSpec,
  withinInteger,
} from "./limits";
import { key, type Point, type Block, type Plan } from "./plan";
type Diff = { at: string; before: Block | null; after: Block | null };
export type History = { plan: Plan; past: Diff[][]; future: Diff[][] };
export const start = (plan: Plan): History => ({ plan, past: [], future: [] });
function apply(h: History, changes: Diff[], reverse = false): History {
  const plan = new Map(h.plan);
  for (const d of changes) {
    const value = reverse ? d.before : d.after;
    if (value) plan.set(d.at, value);
    else plan.delete(d.at);
  }
  const past = reverse ? h.past.slice(0, -1) : [...h.past.slice(-199), changes];
  let count = 0;
  for (let i = past.length - 1; i >= 0; i--) {
    count += past[i].length;
    if (count > 100000) {
      past.splice(0, i + 1);
      break;
    }
  }
  return {
    plan,
    past,
    future: reverse ? [...h.future, changes] : h.future.slice(0, -1),
  };
}
export function edit(
  h: History,
  pos: Point,
  value: Pick<Block, "id" | "states"> | null,
): History {
  const at = key(pos),
    before = h.plan.get(at) ?? null;
  if (!!before === !!value) return h;
  if (value && !validBlockSpec(value)) throw Error("Ungültiger Block");
  if (value && ![pos.x, pos.y, pos.z].every((n) => withinInteger(n)))
    throw Error("Außerhalb des Koordinatenlimits");
  if (value && h.plan.size >= MAX_PLACEMENTS)
    throw Error(`Maximal ${MAX_PLACEMENTS} Platzierungen`);
  if (value && h.plan.size >= MAX_BLOCK_TYPES) {
    const types = new Set([...h.plan.values()].map((b) => b.id));
    if (!types.has(value.id) && types.size >= MAX_BLOCK_TYPES)
      throw Error(`Maximal ${MAX_BLOCK_TYPES} Blocktypen`);
  }
  const { x, y, z } = pos,
    after = value
      ? { id: value.id, states: { ...value.states }, x, y, z }
      : null;
  return apply({ ...h, future: [] }, [{ at, before, after }]);
}
export const undo = (h: History) =>
  h.past.length ? apply(h, h.past.at(-1)!, true) : h;
export const redo = (h: History) =>
  h.future.length ? apply(h, h.future.at(-1)!) : h;

export function batch(h: History, next: Plan) {
  const changes: Diff[] = [];
  for (const at of new Set([...h.plan.keys(), ...next.keys()])) {
    const before = h.plan.get(at) ?? null,
      after = next.get(at) ?? null;
    if (before !== after) changes.push({ at, before, after });
  }
  return changes.length ? apply({ ...h, future: [] }, changes) : h;
}

export const MAX_EDITOR_SELECTION = 512;

export function removeSelected(
  h: History,
  selected: ReadonlySet<string>,
): History {
  const changes: Diff[] = [];
  for (const at of selected) {
    const before = h.plan.get(at);
    if (before) changes.push({ at, before, after: null });
  }
  return changes.length ? apply({ ...h, future: [] }, changes) : h;
}
