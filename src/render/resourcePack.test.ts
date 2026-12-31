import { Uint8ArrayReader, Uint8ArrayWriter, ZipWriter } from "@zip.js/zip.js";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { readPackTextures } from "./resourcePack";
import { surfaceMaterialId } from "./models";
import { serverTextureByteLimit } from "./serverTextureWire";
import { isChestAtlas, textureSlots, type TextureSlot } from "./textures";

const assets = "assets/minecraft/textures/block/";
async function zip(entries: [string, Uint8Array<ArrayBuffer>][], level = 6) {
  const writer = new ZipWriter(new Uint8ArrayWriter(), {
    useWebWorkers: false,
    level,
  });
  for (const [name, data] of entries)
    await writer.add(name, new Uint8ArrayReader(data));
  return new Uint8Array(await writer.close());
}
const payload = Uint8Array.from({ length: 64 }, (_, i) => i);

const officialJar = process.env.PLANCRAFT_CLIENT_JAR;
test.skipIf(!officialJar)(
  "loads the real chest atlases and workbench faces used at the BlueMap site",
  async () => {
    const archive = await readFile(officialJar!);
    const entries = await readPackTextures(new Blob([archive]), "client");
    for (const [slot, size] of [
      ["minecraft:chest|normal_left", 64],
      ["minecraft:chest|normal_right", 64],
      ["minecraft:crafting_table|front", 16],
      ["minecraft:crafting_table|side", 16],
      ["minecraft:crafting_table|top", 16],
    ] as const) {
      const bytes = entries.get(slot as TextureSlot);
      expect(bytes, slot).toBeDefined();
      expect([
        new DataView(bytes!).getUint32(16),
        new DataView(bytes!).getUint32(20),
      ]).toEqual([size, size]);
    }
  },
);
test.skipIf(!officialJar)(
  "maps every Kuhstall material to an exact texture in the official client",
  async () => {
    const archive = await readFile(officialJar!);
    const textures = await readPackTextures(new Blob([archive]), "client");
    const expected = [
      "minecraft:spruce_planks",
      "minecraft:stripped_spruce_log",
      "minecraft:cobblestone",
      "minecraft:coarse_dirt",
      "minecraft:hay_block",
      "minecraft:lantern",
      "minecraft:barrel",
      "minecraft:cauldron",
      "minecraft:oxeye_daisy",
      "minecraft:poppy",
    ];
    expect([...textures.keys()]).toEqual(expect.arrayContaining(expected));
    const blocks = [
      "minecraft:spruce_stairs",
      "minecraft:spruce_fence",
      "minecraft:spruce_planks",
      "minecraft:stripped_spruce_log",
      "minecraft:cobblestone",
      "minecraft:cobblestone_stairs",
      "minecraft:cobblestone_wall",
      "minecraft:coarse_dirt",
      "minecraft:spruce_slab",
      "minecraft:hay_block",
      "minecraft:lantern",
      "minecraft:barrel",
      "minecraft:water_cauldron",
      "minecraft:spruce_fence_gate",
      "minecraft:oxeye_daisy",
      "minecraft:poppy",
    ];
    const available = new Set<string>(textures.keys());
    for (const id of blocks)
      expect(available.has(surfaceMaterialId(id)), id).toBe(true);
  },
);

const officialArchive = process.env.PLANCRAFT_CLIENT_JAR;
test.skipIf(!officialArchive || !existsSync(officialArchive))(
  "matches 158 exact supported PNG paths in the pinned official client archive",
  async () => {
    const archive = await readFile(officialArchive!);
    const textures = await readPackTextures(new Blob([archive]), "client");
    expect(textures.size).toBe(158);
    expect([...textures.keys()].sort()).toEqual([...textureSlots].sort());
    for (const [slot, png] of textures) {
      const header = new DataView(png);
      expect([header.getUint32(16), header.getUint32(20)], slot).toEqual(
        isChestAtlas(slot)
          ? [64, 64]
          : slot === "minecraft:lantern"
            ? [16, 48]
            : [16, 16],
      );
    }
    const response = JSON.stringify({
      version: 1,
      textures: Array.from(textures, ([slot, png]) => [
        slot,
        Buffer.from(png).toString("base64"),
      ]),
    });
    expect(Buffer.byteLength(response)).toBeLessThan(serverTextureByteLimit);
  },
);

test("recognizes a broad exact set of supported solid block textures", async () => {
  const names = [
    "amethyst_block",
    "ancient_debris_side",
    "basalt_side",
    "bone_block_side",
    "dried_kelp_side",
    "honey_block_side",
    "mycelium_top",
    "polished_basalt_side",
    "purpur_pillar_side",
    "magma",
    "quartz_block_bottom",
    "red_sandstone_top",
    "sandstone_top",
    "snow",
    "blackstone",
    "bricks",
    "calcite",
    "copper_block",
    "deepslate",
    "diamond_block",
    "gold_block",
    "moss_block",
    "nether_bricks",
    "obsidian",
    "quartz_block_side",
    "redstone_block",
    "tuff",
  ];
  const file = await zip(
    names.map((name) => [assets + name + ".png", payload]),
  );
  const textures = await readPackTextures(new Blob([file]));
  expect([...textures.keys()]).toEqual([
    "minecraft:amethyst_block",
    "minecraft:ancient_debris",
    "minecraft:basalt",
    "minecraft:bone_block",
    "minecraft:dried_kelp_block",
    "minecraft:honey_block",
    "minecraft:mycelium",
    "minecraft:polished_basalt",
    "minecraft:purpur_pillar",
    "minecraft:smooth_quartz",
    "minecraft:smooth_red_sandstone",
    "minecraft:smooth_sandstone",
    "minecraft:snow_block",
    "minecraft:blackstone",
    "minecraft:bricks",
    "minecraft:calcite",
    "minecraft:copper_block",
    "minecraft:deepslate",
    "minecraft:diamond_block",
    "minecraft:gold_block",
    "minecraft:moss_block",
    "minecraft:nether_bricks",
    "minecraft:obsidian",
    "minecraft:quartz_block",
    "minecraft:redstone_block",
    "minecraft:tuff",
  ]);
});

test("recognizes the three supported trapdoor textures, not arbitrary variants", async () => {
  const file = await zip(
    ["oak", "spruce", "dark_oak", "custom"].map((wood) => [
      assets + `${wood}_trapdoor.png`,
      payload,
    ]),
  );
  expect([...(await readPackTextures(new Blob([file]))).keys()]).toEqual([
    "minecraft:oak_trapdoor",
    "minecraft:spruce_trapdoor",
    "minecraft:dark_oak_trapdoor",
  ]);
});

test("maps only exact root block paths to texture slots", async () => {
  const pack = await zip([
    [assets + "spruce_log_top.png", payload],
    [assets + "spruce_log_top.png.mcmeta", payload],
    ["folder/" + assets + "bricks.png", payload],
    ["assets/custom/textures/block/stone.png", payload],
    [assets + "spruce_log.png", payload],
  ]);
  const result = await readPackTextures(new Blob([pack]));
  expect([...result.keys()]).toEqual([
    "minecraft:spruce_log|end",
    "minecraft:spruce_log",
  ]);
  for (const bytes of result.values())
    expect(new Uint8Array(bytes)).toEqual(payload);
});

test("maps vanilla door halves to independent slots and ignores other variants", async () => {
  const woods = ["oak", "spruce", "dark_oak"];
  const names = [
    ...woods.flatMap((wood) => [`${wood}_door_bottom`, `${wood}_door_top`]),
    "oak_door",
    "iron_door_top",
    "custom_door_bottom",
  ];
  const pack = await zip(
    names.map((name, i) => [
      assets + name + ".png",
      Uint8Array.from(payload, (n) => n + i),
    ]),
  );
  const textures = await readPackTextures(new Blob([pack]));
  expect([...textures.keys()]).toEqual(
    woods.flatMap((wood) => [
      `minecraft:${wood}_door|lower`,
      `minecraft:${wood}_door|upper`,
    ]),
  );
  expect(
    [...textures.values()].map((bytes) => new Uint8Array(bytes)[0]),
  ).toEqual([0, 1, 2, 3, 4, 5]);
});

test("reads client JAR grass and roof textures but never classes or block models", async () => {
  const file = await zip([
    [assets + "grass_block_side.png", payload],
    [assets + "grass_block_top.png", payload],
    [assets + "grass_block_side_overlay.png", payload],
    [assets + "deepslate_tiles.png", payload],
    ["assets/minecraft/models/block/stone.json", new Uint8Array(20_000)],
    ["net/minecraft/client/Main.class", payload],
  ]);
  expect([
    ...(await readPackTextures(new Blob([file]), "client")).keys(),
  ]).toEqual([
    "minecraft:grass_block",
    "minecraft:grass_block|top",
    "minecraft:grass_block|overlay",
    "minecraft:deepslate_tiles",
  ]);
  const server = await zip([["META-INF/versions/26.4.1/server.jar", payload]]);
  await expect(readPackTextures(new Blob([server]), "client")).rejects.toThrow(
    "nicht die Server-JAR",
  );
});

test("rejects a pack that contains no supported paths", async () => {
  const pack = await zip([[assets + "unsupported.png", payload]]);
  await expect(readPackTextures(new Blob([pack]))).rejects.toThrow(
    "keine passenden",
  );
});

test("enforces the bounds on archive and individual texture size", async () => {
  const tooLarge = new Uint8Array(32 * 1024 * 1024 + 1);
  await expect(readPackTextures(new Blob([tooLarge]))).rejects.toThrow(
    "32 MiB",
  );
  const pack = await zip([
    [assets + "bricks.png", new Uint8Array(1024 * 1024 + 1)],
  ]);
  await expect(readPackTextures(new Blob([pack]))).rejects.toThrow("1 MiB");
});

test("rejects truncated archives and corrupted stored payloads", async () => {
  const pack = await zip([[assets + "bricks.png", payload]], 0);
  const position = Buffer.from(pack).indexOf(payload);
  expect(position).toBeGreaterThan(0);
  pack[position] ^= 0xff;
  await expect(readPackTextures(new Blob([pack]))).rejects.toThrow();
  await expect(
    readPackTextures(new Blob([pack.slice(0, -22)])),
  ).rejects.toThrow();
});

test("rejects duplicate supported paths without choosing a winner", async () => {
  const filename = assets + "bricks.png";
  const placeholder = assets + "unique.png";
  const pack = Buffer.from(
    await zip(
      [
        [filename, payload],
        [placeholder, payload],
      ],
      0,
    ),
  );
  const local = pack.indexOf(placeholder),
    directory = pack.indexOf(placeholder, local + 1);
  expect(local).toBeGreaterThan(0);
  expect(directory).toBeGreaterThan(local);
  pack.write(filename, local);
  pack.write(filename, directory);
  await expect(
    readPackTextures(new Blob([new Uint8Array(pack)])),
  ).rejects.toThrow("doppelte Texturpfade");
});
