import type { Block } from "./plan";

export const MAX_COORDINATE = 35000000;
export const MAX_PLACEMENTS = 50000;
export const MAX_BLOCK_TYPES = 512;

export function withinInteger(n: unknown, max = MAX_COORDINATE): n is number {
  return typeof n === "number" && Number.isSafeInteger(n) && Math.abs(n) <= max;
}

export function validBlockSpec(
  value: unknown,
): value is Pick<Block, "id" | "states"> {
  if (!value || typeof value !== "object") return false;
  const { id, states } = value as { id?: unknown; states?: unknown };
  if (
    typeof id !== "string" ||
    id.length > 180 ||
    !/^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(id) ||
    /^minecraft:(air|cave_air|void_air)$/.test(id) ||
    !states ||
    typeof states !== "object" ||
    Array.isArray(states)
  )
    return false;
  const proto = Object.getPrototypeOf(states);
  if (proto !== null && proto !== Object.prototype) return false;
  let length = 0;
  for (const [k, v] of Object.entries(states)) {
    if (
      typeof v !== "string" ||
      !/^[a-z0-9_]+$/.test(k) ||
      !/^[a-z0-9_.-]+$/.test(v)
    )
      return false;
    length += k.length + v.length + 2;
    if (length > 512) return false;
  }
  return true;
}
