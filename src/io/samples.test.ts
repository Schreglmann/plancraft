import { readFileSync } from "node:fs";
import { join } from "node:path";
import { it, expect } from "vitest";
import { decode } from "./nbt";
import { convert } from "./convert";
const dir = process.env.PLANCRAFT_FIXTURES;
const expected: Record<string, number> = {
  "ArmorStand.litematic": 9,
  "Lite.litematic": 122,
  "SimpleHouse.litematic": 78,
  "Subversion.litematic": 8,
  "smallhouse1.schem": 3201,
  "sponge2.schem": 4,
  "sponge3.schem": 4,
  "worldedit-v3.schem": 1016,
};
if (dir)
  for (const name of [...Object.keys(expected), "sponge1.schem"]) {
    it(name, async () => {
      const raw = await decode(Uint8Array.from(readFileSync(join(dir, name))));
      if (name === "sponge1.schem") {
        expect(() => convert(raw)).toThrow(/zu kurz/);
        return;
      }
      const bp = convert(raw);
      expect(bp.regions.length).toBeGreaterThan(0);
      expect(bp.plan.size).toBe(expected[name]);
      expect(bp.regions.length).toBe(name === "Lite.litematic" ? 4 : 1);
    });
  }
else it.skip("set PLANCRAFT_FIXTURES to the public sample directory", () => {});
