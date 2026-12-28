import { it, expect } from "vitest";
import { gzipSync } from "node:zlib";
import { decode } from "./nbt";
it("handles raw and gzip NBT, preserves longs and rejects invalid byte counts", async () => {
  const raw = Uint8Array.of(
    10,
    0,
    0,
    4,
    0,
    1,
    65,
    127,
    255,
    255,
    255,
    255,
    255,
    255,
    255,
    0,
  );
  for (const a of [raw, gzipSync(raw)])
    expect((await decode(Uint8Array.from(a))).A).toBe(9223372036854775807n);
  for (const a of [
    raw.slice(0, -1),
    Uint8Array.of(...raw, 1),
    Uint8Array.of(10, 0, 0, 7, 0, 1, 65, 127, 255, 255, 255, 0),
  ])
    await expect(decode(a)).rejects.toThrow();
});
