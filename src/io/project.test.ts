import { it, expect } from "vitest";
import { cabin } from "../core/plan";
import { stamp } from "../core/materials";
import { serialize, parseProject } from "./project";
it("roundtrips positions, states, progress and typed entity metadata without internal storage keys", () => {
  const plan = cabin(),
    done = new Set([stamp([...plan.values()][0])]),
    vector = { x: 1, y: 1, z: 1 };
  const source = {
    format: "Sponge",
    version: 3,
    dataVersion: 3465,
    unknown: [],
    regions: [
      {
        name: "a",
        position: vector,
        size: vector,
        blockEntities: [
          {
            Count: 3n,
            Pos: Int32Array.of(0, 0, 1),
            Values: BigInt64Array.of(-1n),
          },
        ],
      },
    ],
  };
  const json = serialize({ plan, done, name: "Berg", source });
  const d = parseProject(json);
  expect(d).toEqual({ plan, done, name: "Berg", source });
  expect(serialize(d)).toBe(json);
  const v = JSON.parse(json);
  expect(v.revision).toBeUndefined();
  for (const invalid of [
    { ...v, version: 2 },
    { ...v, blocks: [v.blocks[0], v.blocks[0]] },
    { ...v, blocks: [{ ...v.blocks[0], x: 0.1 }] },
    { ...v, blocks: [{ ...v.blocks[0], id: "=unsafe" }] },
  ])
    expect(() => parseProject(JSON.stringify(invalid))).toThrow();
});
