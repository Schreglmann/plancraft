import { key, type Point, type Plan, type Block } from "../core/plan";
import { palette, short } from "../core/registry";
import type { Compound, Tag } from "./nbt";
type Region = {
  name: string;
  position: Point;
  size: Point;
  blockEntities: Compound[];
};
type Entry = Pick<Block, "id" | "states">;
export type Blueprint = {
  format: string;
  version: number;
  dataVersion: number | null;
  regions: Region[];
  plan: Plan;
  unknown: string[];
};
function check(ok: unknown, msg: string): asserts ok {
  if (!ok) throw Error(msg);
}
function obj(t: Tag): Compound {
  check(
    t && typeof t === "object" && !Array.isArray(t) && !ArrayBuffer.isView(t),
    "Compound fehlt",
  );
  return t as Compound;
}
function list(t: Tag) {
  check(Array.isArray(t), "Liste fehlt");
  return t.map(obj);
}
function num(t: Tag) {
  check(
    typeof t === "number" && Number.isSafeInteger(t) && Math.abs(t) <= 31000000,
    "Ungültige Ganzzahl",
  );
  return t;
}
function entry(id: Tag, props: Compound): Entry {
  check(
    typeof id === "string" &&
      id.length <= 180 &&
      /^[a-z0-9_.-]+:[a-z0-9./_-]+$/.test(id),
    "Ungültige Block-ID",
  );
  const states: Record<string, string> = Object.create(null);
  let length = 0;
  for (const [k, v] of Object.entries(props)) {
    check(
      typeof v === "string" &&
        /^[a-z0-9_]+$/.test(k) &&
        /^[a-z0-9_.-]+$/.test(v),
      "Ungültiger Block State",
    );
    length += k.length + v.length + 2;
    check(length <= 512, "Zu viele States");
    states[k] = v;
  }
  return { id, states };
}
function parseName(text: string) {
  const match = /^([^\[\]]+)(?:\[([^\]]*)\])?$/.exec(text);
  check(match, "Ungültige Palette");
  const props: Compound = Object.create(null);
  if (match[2])
    for (const pair of match[2].split(",")) {
      const parts = pair.split("=");
      check(
        parts.length === 2 && !Object.hasOwn(props, parts[0]),
        "Ungültige State-Liste",
      );
      props[parts[0]] = parts[1];
    }
  return entry(match[1], props);
}
function sponge(d: Compound, version: number, put: Writer) {
  check([1, 2, 3].includes(version), "Sponge-Version nicht unterstützt");
  const size = { x: num(d.Width), y: num(d.Height), z: num(d.Length) };
  check(
    Object.values(size).every((x) => x > 0),
    "Ungültige Dimensionen",
  );
  const off = d.Offset ?? new Int32Array(3);
  check(off instanceof Int32Array && off.length === 3, "Ungültiger Offset");
  const position = { x: num(off[0]), y: num(off[1]), z: num(off[2]) };
  const data = version === 3 ? obj(d.Blocks) : d,
    raw = version === 3 ? data.Data : data.BlockData;
  check(raw instanceof Uint8Array, "BlockData fehlt");
  const lookup = new Map<number, Entry>();
  for (const [name, value] of Object.entries(obj(data.Palette))) {
    const id = num(value);
    check(
      id >= 0 && !lookup.has(id) && lookup.size < 8192,
      "Ungültiger Palettenindex",
    );
    lookup.set(id, parseName(name));
  }
  let cursor = 0;
  put(
    {
      position,
      size,
      name: "Schematic",
      blockEntities: list(data.BlockEntities ?? data.TileEntities ?? []),
    },
    () => {
      let index = 0;
      for (let shift = 0; shift <= 28; shift += 7) {
        check(cursor < raw.length, "BlockData zu kurz");
        const byte = raw[cursor++];
        index += (byte & 127) * 2 ** shift;
        if (!(byte & 128)) return lookup.get(index);
      }
      throw Error("Ungültiger VarInt");
    },
  );
  check(cursor === raw.length, "Überzählige Blockdaten");
}
function point(t: Tag): Point {
  const p = obj(t);
  return { x: num(p.x), y: num(p.y), z: num(p.z) };
}
function litematic(d: Compound, version: number, put: Writer) {
  check([4, 5, 6].includes(version), "Litematica-Version nicht unterstützt");
  const regions = Object.entries(obj(d.Regions));
  check(
    regions.length > 0 && regions.length <= 256,
    "Ungültige Anzahl Regionen",
  );
  for (const [name, value] of regions) {
    const r = obj(value),
      size = point(r.Size),
      position = point(r.Position),
      words = r.BlockStates;
    const pal = list(r.BlockStatePalette).map((p) =>
      entry(p.Name, obj(p.Properties ?? {})),
    );
    check(pal.length > 0 && pal.length <= 8192, "Ungültige Palette");
    const bits = Math.max(2, Math.ceil(Math.log2(pal.length))),
      mask = (1n << BigInt(bits)) - 1n;
    check(
      words instanceof BigInt64Array &&
        words.length ===
          Math.ceil((Math.abs(size.x * size.y * size.z) * bits) / 64),
      "BlockStates-Länge passt nicht zur Region",
    );
    put(
      { name, position, size, blockEntities: list(r.TileEntities ?? []) },
      (i) => {
        const bit = i * bits,
          word = Math.floor(bit / 64),
          shift = bit % 64;
        let packed = BigInt.asUintN(64, words[word]) >> BigInt(shift);
        if (shift + bits > 64) packed |= words[word + 1] << BigInt(64 - shift);
        return pal[Number(packed & mask)];
      },
    );
  }
}
type Writer = (r: Region, at: (i: number) => Entry | undefined) => void;
export function convert(root: Compound): Blueprint {
  const d = root.Schematic ? obj(root.Schematic) : root,
    version = num(d.Version);
  const plan: Plan = new Map(),
    regions: Region[] = [],
    unknown = new Set<string>(),
    types = new Set<string>();
  let cells = 0;
  const put: Writer = (r, at) => {
    const { size, position: p } = r,
      w = Math.abs(size.x),
      h = Math.abs(size.y),
      l = Math.abs(size.z),
      count = w * h * l;
    cells += count;
    check(
      count > 0 && cells <= 2000000,
      "Ungültiges Volumen oder über 2 Mio. Zellen",
    );
    const x0 = p.x + Math.min(0, size.x + 1),
      y0 = p.y + Math.min(0, size.y + 1),
      z0 = p.z + Math.min(0, size.z + 1);
    regions.push(r);
    for (let i = 0; i < count; i++) {
      const state = at(i);
      check(state, "Unbekannter Palettenindex");
      if (/^minecraft:(air|cave_air|void_air)$/.test(state.id)) continue;
      const b = {
        ...state,
        x: x0 + (i % w),
        y: y0 + Math.floor(i / (w * l)),
        z: z0 + (Math.floor(i / w) % l),
      };
      const k = key(b);
      check(!plan.has(k), "Überlappende Platzierungen in Regionen");
      types.add(b.id);
      check(
        types.size <= 512 && plan.size < 50000,
        "Maximal 512 Typen und 50.000 Blocks",
      );
      if (!Object.hasOwn(palette, short(b.id))) unknown.add(b.id);
      plan.set(k, b);
    }
  };
  const format = d.Regions ? "Litematica" : "Sponge",
    dataVersion = d.Regions
      ? num(d.MinecraftDataVersion)
      : version === 1 && d.DataVersion === undefined
        ? null
        : num(d.DataVersion);
  if (d.Regions) litematic(d, version, put);
  else sponge(d, version, put);
  return { format, version, dataVersion, regions, plan, unknown: [...unknown] };
}
