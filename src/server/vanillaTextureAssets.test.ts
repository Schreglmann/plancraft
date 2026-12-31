import { expect, it } from "vitest";
import { readVerifiedVanillaClient } from "./vanillaTextures";
import { vanillaTextureAssets } from "./vanillaTextureAssets";
import { loadVanillaModelCatalog } from "./vanillaModelCatalog";
import { decodeModelCatalogue, vanillaPlanSource } from "../render/vanillaPlan";

it.skipIf(!process.env.PLANCRAFT_CLIENT_JAR)(
  "checks original textures against every vanilla block's default render model",
  async () => {
    const archive = await readVerifiedVanillaClient(
      process.env.PLANCRAFT_CLIENT_JAR!,
    );
    const assets = vanillaTextureAssets(archive);
    expect(assets.size).toBe(2904);
    const catalogue = await loadVanillaModelCatalog(archive);
    expect(
      catalogue.referencedTextureIds.filter((id) => !assets.has(id)),
    ).toEqual(["minecraft:missingno"]);
    const files = decodeModelCatalogue(
      JSON.stringify({
        version: 1,
        blockstates: [...catalogue.blockstates],
        models: [...catalogue.models],
      }),
    );
    const resolve = vanillaPlanSource(files);
    const missing = new Set<string>();
    const invisible: string[] = [];
    let baked = 0;
    for (const id of files.blockstates.keys()) {
      const { parts, particle } = resolve({ id, x: 0, y: 0, z: 0, states: {} });
      if (parts.length) baked++;
      if (!parts.length && !particle) invisible.push(id);
      const textures = parts.flatMap((part) =>
        part.model.elements.flatMap((element) =>
          Object.values(element.faces).map((face) => face.texture),
        ),
      );
      if (particle) textures.push(particle.split("|")[0]);
      for (const texture of textures)
        if (!assets.has(texture)) missing.add(texture);
    }
    expect({
      baked,
      fallback: files.blockstates.size - baked - invisible.length,
      invisible: invisible.sort(),
      missing: [...missing].sort(),
    }).toEqual({
      baked: 1219,
      fallback: 88,
      invisible: [
        "minecraft:air",
        "minecraft:barrier",
        "minecraft:cave_air",
        "minecraft:light",
        "minecraft:structure_void",
        "minecraft:void_air",
      ],
      missing: [],
    });
  },
);
