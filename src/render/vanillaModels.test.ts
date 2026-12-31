import { describe, expect, it } from "vitest";
import { resolveVanillaBlockstate, type VanillaFiles } from "./vanillaModels";

const files: VanillaFiles = {
  blockstates: new Map([
    [
      "demo:block",
      JSON.stringify({
        variants: {
          "axis=y": { model: "demo:block/log", x: 90 },
          "": { model: "demo:block/cube" },
        },
        multipart: [
          {
            when: { north: "true", powered: "false" },
            apply: { model: "demo:block/arm", y: 90 },
          },
          {
            when: { OR: [{ east: "true" }, { west: "true" }] },
            apply: [
              { model: "demo:block/arm", weight: 20 },
              { model: "demo:block/cube" },
            ],
          },
        ],
      }),
    ],
  ]),
  models: new Map([
    [
      "demo:block/log",
      JSON.stringify({
        parent: "demo:block/cube",
        textures: { side: "demo:block/bark", particle: "#side" },
      }),
    ],
    [
      "demo:block/cube",
      JSON.stringify({
        textures: { all: "demo:block/stone" },
        elements: [
          {
            from: [0, 0, 0],
            to: [16, 16, 16],
            faces: { north: { texture: "#all", uv: [0, 0, 16, 16] } },
          },
        ],
      }),
    ],
    [
      "demo:block/arm",
      JSON.stringify({
        parent: "demo:block/cube",
        textures: { side: "demo:block/arm" },
      }),
    ],
  ]),
};

describe("resolveVanillaBlockstate", () => {
  it("selects a matching variant and resolves inherited texture bindings", () => {
    const result = resolveVanillaBlockstate("demo:block", { axis: "y" }, files);
    expect(result.models).toHaveLength(1);
    expect(result.models[0].rotation).toEqual({ x: 90, y: 0, uvlock: false });
    expect(result.models[0].textures).toMatchObject({
      side: "demo:block/bark",
      particle: "demo:block/bark",
    });
    expect(result.textures).toEqual(["demo:block/bark", "demo:block/stone"]);
  });

  it("applies multipart conditions as AND, nested OR, and stable first choice", () => {
    const result = resolveVanillaBlockstate(
      "demo:block",
      { north: "true", powered: "false", east: "true" },
      files,
    );
    expect(result.models.map((m) => m.model)).toEqual([
      "demo:block/log",
      "demo:block/arm",
      "demo:block/arm",
    ]);
  });

  it("matches known properties from incomplete states and defaults missing boolean gates to false", () => {
    const result = resolveVanillaBlockstate(
      "demo:block",
      { axis: "x" },
      {
        ...files,
        blockstates: new Map([
          [
            "demo:block",
            JSON.stringify({
              variants: {
                "axis=y,facing=north": { model: "demo:block/log" },
                "axis=x,facing=south": { model: "demo:block/cube" },
              },
              multipart: [
                {
                  when: { powered: "false" },
                  apply: { model: "demo:block/arm" },
                },
              ],
            }),
          ],
        ]),
      },
    );
    expect(result.models.map((m) => m.model)).toEqual([
      "demo:block/cube",
      "demo:block/arm",
    ]);
  });

  it("retains particle bindings for parent models without explicit elements", () => {
    const result = resolveVanillaBlockstate(
      "demo:special",
      {},
      {
        blockstates: new Map([
          [
            "demo:special",
            JSON.stringify({
              variants: { "": { model: "demo:block/special" } },
            }),
          ],
        ]),
        models: new Map([
          [
            "demo:block/special",
            JSON.stringify({
              parent: "builtin/entity",
              textures: { particle: "demo:block/stone" },
            }),
          ],
        ]),
      },
    );
    expect(result.unsupported).toBe(false);
    expect(result.models[0]).toMatchObject({
      textures: { particle: "demo:block/stone" },
    });
    expect(result.models[0].elements).toBeUndefined();
  });

  it("resolves sprite objects and preserves translucent texture metadata", () => {
    const result = resolveVanillaBlockstate(
      "demo:glass",
      {},
      {
        blockstates: new Map([
          [
            "demo:glass",
            JSON.stringify({ variants: { "": { model: "demo:block/glass" } } }),
          ],
        ]),
        models: new Map([
          [
            "demo:block/glass",
            JSON.stringify({
              parent: "demo:block/cube",
              textures: {
                all: { force_translucent: true, sprite: "demo:block/pane" },
              },
            }),
          ],
          [
            "demo:block/cube",
            JSON.stringify({
              textures: { all: "demo:block/default" },
              elements: [
                {
                  from: [0, 0, 0],
                  to: [16, 16, 16],
                  faces: { north: { texture: "#all" } },
                },
              ],
            }),
          ],
        ]),
      },
    );
    expect(result.textures).toEqual(["demo:block/pane"]);
    expect(result.models[0].forceTranslucent).toEqual(["all"]);
  });

  it("reports malformed/missing blockstates as unsupported instead of throwing", () => {
    expect(
      resolveVanillaBlockstate("demo:missing", {}, files).unsupported,
    ).toBe(true);
  });
});
