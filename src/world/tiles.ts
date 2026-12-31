export const maps = ["world", "world_the_nether", "world_the_end"];
export type Tile = { map: string; x: number; z: number };
export const maxPacked = 4 * 1024 * 1024,
  maxRaw = 16 * 1024 * 1024;
function check(ok: unknown): asserts ok {
  if (!ok) throw Error("Ungültige oder nicht unterstützte BlueMap-Daten");
}
export const worldLimit = 30000000;
export const tileAxis = (n: number) => {
  check(Number.isSafeInteger(n) && Math.abs(n) <= 1000000);
  return (n < 0 ? "-" : "") + String(Math.abs(n)).split("").join("/");
};
export function tilePath({ map, x, z }: Tile) {
  check(maps.includes(map));
  return `/maps/${map}/tiles/0/x${tileAxis(x)}/z${tileAxis(z)}.prbm`;
}
export const tileStart = (i: number) => i * 32 + 2;
export function area(map: string, x: number, z: number, r: number) {
  check(
    maps.includes(map) &&
      [x, z, r].every(Number.isSafeInteger) &&
      Math.max(Math.abs(x), Math.abs(z)) <= worldLimit &&
      r >= 0 &&
      r <= 32,
  );
  const index = (p: number) => Math.floor((p - 2) / 32),
    tiles: Tile[] = [];
  for (let j = index(z - r); j <= index(z + r); j++)
    for (let i = index(x - r); i <= index(x + r); i++)
      tiles.push({ x: i, z: j, map });
  const cost = (t: Tile) => (t.x - index(x)) ** 2 + (t.z - index(z)) ** 2;
  return tiles.sort((a, b) => cost(a) - cost(b) || a.z - b.z || a.x - b.x);
}
export function terrainOpacity(value?: number) {
  return value == null || !Number.isFinite(value)
    ? 1
    : Math.max(0, Math.min(1, value));
}
export function terrainCrop(
  centerX: number,
  centerZ: number,
  originX: number,
  originZ: number,
  radius: number,
) {
  const minX =
      radius === 0
        ? tileStart(Math.floor((centerX - 2) / 32)) - originX - 0.5
        : centerX - originX - radius - 0.5,
    maxX = radius === 0 ? minX + 32 : centerX - originX + radius + 0.5,
    minZ =
      radius === 0
        ? tileStart(Math.floor((centerZ - 2) / 32)) - originZ - 0.5
        : centerZ - originZ - radius - 0.5,
    maxZ = radius === 0 ? minZ + 32 : centerZ - originZ + radius + 0.5;
  return { minX, maxX, minZ, maxZ };
}
// BlueMap 5.31 PRBM v1. Only nonindexed geometry is accepted.
export type MaterialGroup = { material: number; start: number; count: number };
export type DecodedTile = {
  positions: Float32Array;
  groups: MaterialGroup[];
  sunlight?: Uint8Array;
  uv?: Float32Array;
};
export function decodeTile(buffer: ArrayBuffer): DecodedTile {
  const b = new Uint8Array(buffer),
    v = new DataView(buffer);
  check(
    b.length >= 8 &&
      b.length <= maxRaw &&
      b[0] === 1 &&
      !(b[1] & 192) &&
      !b[5] &&
      !b[6] &&
      !b[7],
  );
  const little = !(b[1] & 32),
    n = little
      ? b[2] + 256 * b[3] + 65536 * b[4]
      : b[4] + 256 * b[3] + 65536 * b[2];
  check(n % 3 === 0 && n <= 500000);
  let cursor = 8,
    positions: Float32Array | undefined,
    sunlight: Uint8Array | undefined,
    uv: Float32Array | undefined;
  const decoder = new TextDecoder();
  for (let i = 0; i < (b[1] & 31); i++) {
    const zero = b.indexOf(0, cursor);
    check(zero > cursor && zero - cursor <= 64 && zero + 1 < b.length);
    const name = decoder.decode(b.subarray(cursor, zero)),
      flags = b[zero + 1],
      channels = ((flags >> 4) & 3) + 1,
      encoding = flags & 15;
    const size = [0, 4, 0, 1, 2, 0, 4, 1, 2, 0, 4][encoding];
    const start = Math.ceil((zero + 2) / 4) * 4;
    cursor = start + n * channels * size;
    check(size && cursor <= b.length);
    if (name === "position") {
      check(!positions && channels === 3 && encoding === 1);
      positions = new Float32Array(n * 3);
      for (let j = 0; j < positions.length; j++) {
        const val = v.getFloat32(start + 4 * j, little);
        check(Number.isFinite(val) && Math.abs(val) < 100000);
        positions[j] = val;
      }
    } else if (name === "uv" && channels === 2 && encoding === 1) {
      const values = new Float32Array(n * 2);
      for (let j = 0; j < values.length; j++)
        values[j] = v.getFloat32(start + j * 4, little);
      if (
        values.every(
          (value) => Number.isFinite(value) && Math.abs(value) <= 1024,
        )
      )
        uv = values;
    } else if (name === "sunlight") {
      check(!sunlight && channels === 1 && (encoding === 3 || encoding === 7));
      sunlight = b.slice(start, cursor);
      check(sunlight.every((light) => light <= 15));
    }
  }
  check(positions);
  cursor = Math.ceil(cursor / 4) * 4;
  const groups: MaterialGroup[] = [];
  while (cursor + 4 <= b.length) {
    const material = v.getInt32(cursor, little);
    if (material === -1) break;
    check(cursor + 12 <= b.length);
    const start = v.getInt32(cursor + 4, little),
      count = v.getInt32(cursor + 8, little);
    check(
      material >= 0 &&
        start >= 0 &&
        count > 0 &&
        start % 3 === 0 &&
        count % 3 === 0 &&
        start + count <= n,
    );
    groups.push({ material, start, count });
    check(groups.length <= n / 3);
    cursor += 12;
  }
  groups.sort((a, b) => a.start - b.start);
  for (let i = 1; i < groups.length; i++)
    check(groups[i - 1].start + groups[i - 1].count <= groups[i].start);
  return { positions, groups, sunlight, uv };
}
export async function inflate(data: ArrayBuffer) {
  check(data.byteLength <= maxPacked);
  const reader = new Blob([data])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"))
    .getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > maxRaw) {
      await reader.cancel();
      throw Error("Tile zu groß");
    }
    chunks.push(value);
  }
  return decodeTile(await new Blob(chunks).arrayBuffer());
}
