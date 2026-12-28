import { bounds, type Block } from "../core/plan";
import { maxFile } from "./nbt";
import type { Portable } from "./project";

// Only the ASCII subset of Java modified UTF-8 is needed for palette and tag names.
function stateKey(b: Block) {
  const pairs = Object.entries(b.states)
    .sort()
    .map(([k, v]) => {
      if (
        !/^[a-z0-9_]+$/.test(k) ||
        typeof v !== "string" ||
        !/^[a-z0-9_.-]+$/.test(v)
      )
        throw Error("Block State ungültig");
      return `${k}=${v}`;
    })
    .join(",");
  if (
    !/^[a-z0-9_.-]+:[a-z0-9./_-]+$/.test(b.id) ||
    /^minecraft:(air|cave_air|void_air)$/.test(b.id) ||
    b.id.length > 180 ||
    pairs.length > 511
  )
    throw Error("Ungültiger Paletteneintrag");
  return b.id + (pairs ? "[" + pairs + "]" : "");
}
export async function schematic(d: Portable, version: number) {
  if (!Number.isInteger(version) || version < 1 || version > 31000000)
    throw Error("Gültige Minecraft DataVersion eingeben");
  if (d.source?.regions.some((r) => r.blockEntities.length))
    throw Error("Block Entities vorhanden – bitte JSON statt .schem verwenden");
  if (!d.plan.size || d.plan.size > 50000)
    throw Error("1 bis 50.000 Blocks erforderlich");
  const blocks = [...d.plan.values()],
    { min, max } = bounds(blocks),
    width = max.x - min.x + 1,
    height = max.y - min.y + 1,
    length = max.z - min.z + 1,
    count = width * height * length;
  if (
    count > 2000000 ||
    Math.max(width, height, length) > 32767 ||
    Object.values(min).some((n) => Math.abs(n) > 31000000)
  )
    throw Error("Volumen oder Offset zu groß");
  if (new Set(blocks.map((b) => b.id)).size > 512)
    throw Error("Maximal 512 Blocktypen");
  const palette = new Map([["minecraft:air", 0]]),
    cells = new Uint16Array(count);
  for (const b of blocks) {
    const label = stateKey(b);
    if (!palette.has(label)) palette.set(label, palette.size);
    if (palette.size > 8192) throw Error("Zu viele Palettenwerte");
    cells[b.x - min.x + width * (b.z - min.z + length * (b.y - min.y))] =
      palette.get(label)!;
  }
  // Upper bound: two bytes per cell, ASCII palette strings plus tag headers.
  const bytes = new Uint8Array(
      256 +
        count * 2 +
        [...palette.keys()].reduce((s, k) => s + k.length + 7, 0),
    ),
    view = new DataView(bytes.buffer);
  let i = 0;
  function int(n: number) {
    view.setInt32(i, n);
    i += 4;
  }
  function short(n: number) {
    view.setInt16(i, n);
    i += 2;
  }
  function tag(type: number, name: string) {
    bytes[i++] = type;
    short(name.length);
    for (let n = 0; n < name.length; n++) bytes[i++] = name.charCodeAt(n);
  }
  tag(10, "");
  tag(10, "Schematic");
  tag(3, "Version");
  int(3);
  tag(3, "DataVersion");
  int(version);
  tag(2, "Width");
  short(width);
  tag(2, "Height");
  short(height);
  tag(2, "Length");
  short(length);
  tag(11, "Offset");
  int(3);
  int(min.x);
  int(min.y);
  int(min.z);
  tag(10, "Blocks");
  tag(10, "Palette");
  for (const [name, index] of palette) {
    tag(3, name);
    int(index);
  }
  bytes[i++] = 0;
  tag(7, "Data");
  const sizeAt = i;
  int(0);
  for (const n of cells) {
    if (n >= 128) bytes[i++] = (n & 127) | 128;
    bytes[i++] = n >= 128 ? n >>> 7 : n;
  }
  view.setInt32(sizeAt, i - sizeAt - 4);
  bytes[i++] = 0;
  bytes[i++] = 0;
  bytes[i++] = 0;
  const stream = new Blob([bytes.subarray(0, i)])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  const gz = new Uint8Array(await new Response(stream).arrayBuffer());
  if (gz.length > maxFile) throw Error("Ausgabe größer als 8 MiB");
  return gz;
}
