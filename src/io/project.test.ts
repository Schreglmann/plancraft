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

it("roundtrips bounded explicit BlueMap planning intent with an origin", () => {
  const plan = cabin();
  const json = serialize({
    plan,
    done: new Set(),
    name: "Berg",
    origin: { x: 120, y: 64, z: -30 },
    blueMap: { map: "world_the_nether", radius: 32 },
  });
  expect(JSON.parse(json).blueMap).toEqual({ map: "world_the_nether", radius: 32 });
  expect(parseProject(json).blueMap).toEqual({ map: "world_the_nether", radius: 32 });
  expect(serialize(parseProject(json))).toBe(json);
});
it("rejects malformed or unpositioned BlueMap planning intent", () => {
  const base = JSON.parse(serialize({
    plan: cabin(), done: new Set(), name: "Berg", origin: { x: 1, y: 2, z: 3 },
  }));
  for (const blueMap of [
    { map: "world", radius: -1 }, { map: "world", radius: 33 },
    { map: "unknown", radius: 0 }, { map: "world", radius: 1.5 }, {},
  ]) expect(() => parseProject(JSON.stringify({ ...base, blueMap }))).toThrow();
  const noOrigin = { ...base, blueMap: { map: "world", radius: 0 } };
  delete noOrigin.origin;
  expect(() => parseProject(JSON.stringify(noOrigin))).toThrow();
});

it("keeps dig and clearance boxes separate on export", () => {
  const p = { x: 1, y: 2, z: 3 },
    zones = [{ kind: "dig" as const, min: p, max: p }];
  const json = serialize({
    plan: new Map(),
    done: new Set(),
    name: "Raum",
    zones,
  });
  expect(parseProject(json).zones).toEqual(zones);
  expect(() => parseProject(json.replace('"dig"', '"stone"'))).toThrow();
});
it("reads legacy wall-variant packing marks and writes the canonical item ID", () => {
  const wall = {
    id: "minecraft:white_wall_banner",
    x: 1,
    y: 0,
    z: 0,
    states: { facing: "west" },
  };
  const draft = {
    format: "plancraft",
    version: 1,
    name: "Wall",
    blocks: [wall],
    packed: [[0, wall.id]],
    built: [],
  };
  const decoded = parseProject(JSON.stringify(draft));
  expect(decoded.packed?.size).toBe(1);
  const portable = JSON.parse(serialize(decoded));
  expect(portable.blocks).toEqual([wall]);
  expect(portable.packed).toEqual([[0, "minecraft:white_banner"]]);
  expect(() =>
    parseProject(
      JSON.stringify({
        ...draft,
        packed: [
          [0, wall.id],
          [0, "minecraft:white_banner"],
        ],
      }),
    ),
  ).toThrow();
});
it("reads obsolete upper-plant packing marks but drops only the obsolete item on export", () => {
  const id = "minecraft:small_dripleaf";
  const blocks = [
    { id, x: 0, y: 1, z: 0, states: { half: "lower" } },
    { id, x: 0, y: 2, z: 0, states: { half: "upper", waterlogged: "true" } },
  ];
  const json = JSON.stringify({
    format: "plancraft",
    version: 1,
    name: "Plant",
    blocks,
    packed: [
      [0, id],
      [1, id],
      [1, "minecraft:water_bucket"],
    ],
    built: [1],
  });
  const portable = JSON.parse(serialize(parseProject(json)));
  expect(portable.blocks).toEqual(blocks);
  expect(portable.packed).toEqual([
    [0, id],
    [1, "minecraft:water_bucket"],
  ]);
  expect(portable.built).toEqual([1]);
});
