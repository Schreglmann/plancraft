import { groupName, groupNames } from "../core/groups";
import { key, type Point, type Plan } from "../core/plan";
import { stamp, packKey, requirements } from "../core/materials";
import type { Blueprint } from "./convert";
import type { Tag, Compound } from "./nbt";
import { zones as validateZones, type Zone } from "../core/space";
export type Portable = {
  packed?: Set<string>;
  zones?: Zone[];
  origin?: Point;
  name: string;
  plan: Plan;
  done: Set<string>;
  source?: Omit<Blueprint, "plan">;
};
export const maxJSON = 32 * 1024 * 1024;
function check(ok: unknown): asserts ok {
  if (!ok) throw Error("Ungültiges Plancraft-Projekt (v1)");
}
function record(t: unknown): asserts t is Record<string, unknown> {
  check(t && typeof t === "object" && !Array.isArray(t));
}
function integer(x: unknown, max = 35000000): number {
  check(typeof x === "number" && Number.isSafeInteger(x) && Math.abs(x) <= max);
  return x;
}
function point(v: unknown): Point {
  record(v);
  return { x: integer(v.x), y: integer(v.y), z: integer(v.z) };
}
// Tag objects use explicit envelopes, so arbitrary compound keys remain data.
function encode(v: Tag): unknown {
  if (typeof v === "bigint") return ["long", String(v)];
  if (v instanceof BigInt64Array) return ["longs", Array.from(v, String)];
  if (v instanceof Int32Array) return ["ints", Array.from(v)];
  if (v instanceof Uint8Array) return ["bytes", Array.from(v)];
  if (Array.isArray(v)) return ["list", v.map(encode)];
  if (typeof v === "object")
    return [
      "compound",
      Object.fromEntries(Object.entries(v).map(([k, t]) => [k, encode(t)])),
    ];
  check(typeof v === "string" || Number.isFinite(v));
  return v;
}
function long(v: unknown) {
  check(typeof v === "string" && /^-?\d{1,19}$/.test(v));
  const b = BigInt(v);
  check(BigInt.asIntN(64, b) === b);
  return b;
}
function decode(v: unknown, depth = 0): Tag {
  check(depth <= 48);
  if (typeof v === "string" || (typeof v === "number" && Number.isFinite(v)))
    return v;
  check(Array.isArray(v) && v.length === 2);
  const [kind, value] = v;
  if (kind === "long") return long(value);
  if (kind === "compound") {
    record(value);
    const obj: Compound = Object.create(null);
    for (const [k, item] of Object.entries(value))
      obj[k] = decode(item, depth + 1);
    return obj;
  }
  check(Array.isArray(value));
  if (kind === "list") return value.map((t) => decode(t, depth + 1));
  if (kind === "longs") return BigInt64Array.from(value, long);
  if (kind === "ints")
    return Int32Array.from(value, (x) => {
      const n = integer(x, 2147483648);
      check(n < 2147483648);
      return n;
    });
  check(kind === "bytes");
  return Uint8Array.from(value, (x) => {
    const n = integer(x, 255);
    check(n >= 0);
    return n;
  });
}
function metadata(s: unknown): Portable["source"] {
  if (s === undefined) return;
  record(s);
  check(
    typeof s.format === "string" &&
      Array.isArray(s.unknown) &&
      s.unknown.every((x) => typeof x === "string") &&
      Array.isArray(s.regions) &&
      s.regions.length <= 256,
  );
  return {
    format: s.format,
    unknown: s.unknown,
    version: integer(s.version),
    dataVersion: s.dataVersion === null ? null : integer(s.dataVersion),
    regions: s.regions.map((r) => {
      record(r);
      check(typeof r.name === "string" && Array.isArray(r.blockEntities));
      return {
        name: r.name,
        size: point(r.size),
        position: point(r.position),
        blockEntities: r.blockEntities.map((t) => {
          const tag = decode(t);
          record(tag);
          check(!ArrayBuffer.isView(tag));
          return tag as Compound;
        }),
      };
    }),
  };
}
export function serialize({
  name,
  plan,
  done,
  source,
  origin,
  zones,
  packed,
}: Portable) {
  const blocks = [...plan.values()].sort(
    (a, b) => a.y - b.y || a.z - b.z || a.x - b.x,
  );
  const json = JSON.stringify({
    format: "plancraft",
    version: 1,
    name,
    origin: origin && point(origin),
    zones: zones && validateZones(zones),
    blocks,
    packed: packed?.size
      ? blocks.flatMap((b, i) =>
          requirements(b)
            .filter(([id]) => packed.has(packKey(b, id)))
            .map(([id]) => [i, id]),
        )
      : undefined,
    built: blocks.flatMap((b, i) => (done.has(stamp(b)) ? [i] : [])),
    source: source && {
      format: source.format,
      version: source.version,
      dataVersion: source.dataVersion,
      unknown: source.unknown,
      regions: source.regions.map((r) => ({
        name: r.name,
        position: point(r.position),
        size: point(r.size),
        blockEntities: r.blockEntities.map(encode),
      })),
    },
  });
  if (new TextEncoder().encode(json).length > maxJSON)
    throw Error("Projekt größer als 32 MiB");
  parseProject(json);
  return json;
}
export function parseProject(json: string): Portable {
  check(
    json.length <= maxJSON && new TextEncoder().encode(json).length <= maxJSON,
  );
  const data: unknown = JSON.parse(json);
  record(data);
  const { format, version, name, blocks, built, source } = data;
  check(
    format === "plancraft" &&
      version === 1 &&
      typeof name === "string" &&
      name.trim() &&
      name.length <= 512 &&
      Array.isArray(blocks) &&
      blocks.length <= 50000 &&
      Array.isArray(built) &&
      built.length <= blocks.length,
  );
  const plan: Plan = new Map(),
    types = new Set<string>(),
    done = new Set<string>(),
    indices = new Set(
      built.map((x) => {
        const i = integer(x);
        check(i >= 0 && i < blocks.length);
        return i;
      }),
    );
  for (const [i, b] of blocks.entries()) {
    record(b);
    const { id } = b;
    check(
      typeof id === "string" &&
        id.length <= 180 &&
        /^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(id) &&
        !/^minecraft:(air|cave_air|void_air)$/.test(id),
    );
    const states: Record<string, string> = Object.create(null);
    record(b.states);
    let length = 0;
    for (const [k, v] of Object.entries(b.states)) {
      check(
        typeof v === "string" &&
          /^[a-z0-9_]+$/.test(k) &&
          /^[a-z0-9_.-]+$/.test(v),
      );
      length += k.length + v.length + 2;
      check(length <= 512);
      states[k] = v;
    }
    const block = {
      ...(b.group === undefined ? {} : { group: groupName(b.group) }),
      x: integer(b.x),
      y: integer(b.y),
      z: integer(b.z),
      id,
      states,
    };
    types.add(id);
    check(types.size <= 512 && !plan.has(key(block)));
    plan.set(key(block), block);
    if (indices.has(i)) done.add(stamp(block));
  }
  groupNames(plan.values());
  const packed = new Set<string>();
  if (data.packed !== undefined) {
    check(Array.isArray(data.packed) && data.packed.length <= plan.size * 2);
    const ordered = [...plan.values()];
    for (const pair of data.packed) {
      check(Array.isArray(pair) && pair.length === 2);
      const b = ordered[integer(pair[0])];
      check(b && requirements(b).some(([id]) => id === pair[1]));
      const k = packKey(b, pair[1]);
      check(!packed.has(k));
      packed.add(k);
    }
  }
  return {
    name,
    plan,
    done,
    ...(packed.size ? { packed } : {}),
    source: metadata(source),
    zones:
      data.zones === undefined
        ? undefined
        : validateZones(data.zones as Zone[]),
    origin: data.origin === undefined ? undefined : point(data.origin),
  };
}
