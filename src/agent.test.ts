import { it, expect } from "vitest";
import { spawnSync } from "node:child_process";
function invoke(args: string[], input: string) {
  return spawnSync(
    process.execPath,
    ["--import", "tsx", "src/agent.ts", ...args],
    { input, encoding: "utf8" },
  );
}
it("creates a deterministic room, validates and renders without a browser", () => {
  const ops = [
    {
      op: "create_room",
      from: [-1, 0, -1],
      to: [1, 2, 1],
      id: "minecraft:stone_bricks",
    },
    { op: "remove_block", at: [0, 1, 1] },
  ];
  const result = invoke(["create_project", "Kammer"], JSON.stringify(ops));
  expect(result.stderr).toBe("");
  const d = JSON.parse(result.stdout);
  expect(d.blocks).toHaveLength(25);
  expect(
    JSON.parse(invoke(["validate_project", "-"], result.stdout).stdout),
  ).toMatchObject({ ok: true, blocks: 25 });
  expect(
    invoke(["render_preview", "-", "side"], result.stdout).stdout,
  ).toContain("<svg");
  expect(
    invoke(
      ["create_project", "X"],
      JSON.stringify([{ ...ops[0], to: [200, 200, 200] }]),
    ).status,
  ).not.toBe(0);
  expect(invoke(["validate_project", "-"], "{}").status).not.toBe(0);
});

it("generates tunnel rings and queries local layers, blocks and inventory", () => {
  const d = invoke(
    ["create_project", "Gang"],
    JSON.stringify([
      {
        op: "create_tunnel",
        from: [0, 0, 0],
        to: [2, 2, 2],
        axis: "z",
        id: "minecraft:stone",
      },
    ]),
  ).stdout;
  expect(
    JSON.parse(invoke(["get_materials", "-"], d).stdout)["minecraft:stone"]
      .total,
  ).toBe(24);
  expect(JSON.parse(invoke(["get_layer", "-", "1"], d).stdout)).toHaveLength(6);
  expect(JSON.parse(invoke(["get_block", "-", "1", "1", "0"], d).stdout)).toBe(
    null,
  );
});

it("returns unknown actual excavation for a requested excavation zone", () => {
  const plan = {
    format: "plancraft",
    version: 1,
    name: "Test",
    blocks: [],
    built: [],
    zones: [
      { kind: "dig", min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 2, z: 3 } },
    ],
  };
  expect(
    JSON.parse(
      invoke(["calculate_excavation", "-"], JSON.stringify(plan)).stdout,
    ),
  ).toMatchObject({ requested: 24, actual: null });
});

it("exports gzip bytes without a trailing newline and reimports the plan", () => {
  const project = invoke(
    ["create_project", "Stufe"],
    JSON.stringify([
      {
        op: "place_block",
        id: "minecraft:oak_stairs",
        states: { facing: "west" },
        at: [-3, 0, 8],
      },
    ]),
  ).stdout;
  const call = (args: string[], input: string | Buffer) =>
    spawnSync(process.execPath, ["--import", "tsx", "src/agent.ts", ...args], {
      input,
    });
  const out = call(["export_schematic", "-", "3700"], project);
  expect(out.status).toBe(0);
  const result = call(["import_schematic", "-"], out.stdout);
  expect(result.status).toBe(0);
  expect(JSON.parse(result.stdout.toString()).blocks).toEqual(
    JSON.parse(project).blocks,
  );
});

it("queries a named building part with and without a layer", () => {
  const project = invoke(
    ["create_project", "Tor"],
    JSON.stringify([
      {
        op: "fill_region",
        from: [0, 0, 0],
        to: [2, 1, 0],
        id: "minecraft:stone",
      },
      { op: "group_selection", from: [0, 0, 0], to: [0, 1, 0], name: "A" },
    ]),
  ).stdout;
  for (const args of [[], ["0"]]) {
    const r = invoke(["get_materials", "-", ...args, "--group", "A"], project);
    expect(JSON.parse(r.stdout)["minecraft:stone"].total).toBe(
      args.length ? 1 : 2,
    );
  }
  expect(
    invoke(["get_materials", "-", "--group", "B"], project).status,
  ).not.toBe(0);
});
