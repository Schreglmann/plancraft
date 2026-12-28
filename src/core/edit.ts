import { key, type Point, type Block, type Plan } from "./plan";
type Diff = { at: string; before: Block | null; after: Block | null };
export type History = { plan: Plan; past: Diff[]; future: Diff[] };
export const start = (plan: Plan): History => ({ plan, past: [], future: [] });
function apply(h: History, d: Diff, reverse = false): History {
  const plan = new Map(h.plan),
    value = reverse ? d.before : d.after;
  if (value) plan.set(d.at, value);
  else plan.delete(d.at);
  return {
    plan,
    past: reverse ? h.past.slice(0, -1) : [...h.past.slice(-199), d],
    future: reverse ? [...h.future, d] : h.future.slice(0, -1),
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
  const { x, y, z } = pos,
    after = value
      ? { id: value.id, states: { ...value.states }, x, y, z }
      : null;
  return apply({ ...h, future: [] }, { at, before, after });
}
export const undo = (h: History) =>
  h.past.length ? apply(h, h.past.at(-1)!, true) : h;
export const redo = (h: History) =>
  h.future.length ? apply(h, h.future.at(-1)!) : h;
