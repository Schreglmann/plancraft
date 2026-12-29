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
// BlueMap 5.31 PRBM v1. Only nonindexed geometry is accepted.
export function decodeTile(buffer: ArrayBuffer) {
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
    positions: Float32Array | undefined;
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
    }
  }
  check(positions);
  return { positions };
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
