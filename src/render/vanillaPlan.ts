import { createStore, del, get, set } from "idb-keyval";
import { key as blockKey, type Block, type Plan } from "../core/plan";
import {
  faceNames,
  type VanillaElement,
  type VanillaRenderPart,
  vanillaChest,
} from "./vanillaGeometry";
import {
  resolveVanillaBlockstate,
  type VanillaFiles,
  type VanillaResolvedModel,
} from "./vanillaModels";
import { vanillaModelByteLimit, vanillaModelPath } from "./vanillaModelWire";

const cache = createStore("plancraft-default-models-v1", "packs");
const key = "official";
const record = (data: unknown): data is Record<string, unknown> =>
  !!data && typeof data === "object" && !Array.isArray(data);
const asset = /^minecraft:(?:block|entity)\/[a-z\d_]+(?:\/[a-z\d_]+)*$/;
const vec = (
  value: unknown,
  length: number,
  limit: number,
): value is number[] =>
  Array.isArray(value) &&
  value.length === length &&
  value.every(
    (n) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= limit,
  );
const validAsset = (value: unknown): value is string =>
  typeof value === "string" && asset.test(value);
function normalizedAsset(value: unknown) {
  if (typeof value !== "string") return undefined;
  const key = value.includes(":") ? value : `minecraft:${value}`;
  return validAsset(key) ? key : undefined;
}

export function decodeModelCatalogue(text: unknown): VanillaFiles {
  if (typeof text !== "string" || text.length > vanillaModelByteLimit)
    throw Error("Ungültiger Modellkatalog");
  const data: unknown = JSON.parse(text);
  if (!record(data) || data.version !== 1)
    throw Error("Ungültige Katalogversion");
  function entries(values: unknown, max: number, path: RegExp) {
    if (!Array.isArray(values) || values.length > max)
      throw Error("Ungültiger Modellkatalog");
    const result = new Map<string, string>();
    for (const pair of values) {
      if (
        !Array.isArray(pair) ||
        pair.length !== 2 ||
        typeof pair[0] !== "string" ||
        !path.test(pair[0]) ||
        typeof pair[1] !== "string" ||
        pair[1].length > 128 * 1024 ||
        result.has(pair[0])
      )
        throw Error("Ungültiger Modelleintrag");
      result.set(pair[0], pair[1]);
    }
    return result;
  }
  return {
    blockstates: entries(data.blockstates, 4096, /^minecraft:[a-z\d_]+$/),
    models: entries(
      data.models,
      8192,
      /^minecraft:block\/[a-z\d_]+(?:\/[a-z\d_]+)*$/,
    ),
  };
}

async function textBody(response: Response) {
  const stream = response.body?.getReader();
  if (!stream) throw Error("Modellkatalog fehlt");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let length = 0,
    text = "";
  try {
    for (;;) {
      const { value, done } = await stream.read();
      if (done) return text + decoder.decode();
      length += value.byteLength;
      if (length > vanillaModelByteLimit) throw Error("Modellkatalog zu groß");
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    void stream.cancel().catch(() => {});
  }
}
let defaults: Promise<VanillaFiles | undefined> | undefined;
export function loadVanillaPlan() {
  return (defaults ??= (async () => {
    if (location.protocol === "file:") return undefined;
    const response = await fetch(vanillaModelPath, {
      mode: "same-origin",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    }).catch(() => undefined);
    if (!response) return decodeModelCatalogue(await get(key, cache));
    if (response.status === 204 || response.status === 404) {
      await del(key, cache).catch(() => {});
      return undefined;
    }
    if (
      !response.ok ||
      !response.headers.get("content-type")?.startsWith("application/json")
    )
      return undefined;
    const text = await textBody(response);
    const files = decodeModelCatalogue(text);
    await set(key, text, cache).catch(() => {});
    return files;
  })().catch(() => undefined));
}

function renderPart(
  entry: VanillaResolvedModel,
): VanillaRenderPart | undefined {
  if (!entry.elements?.length || entry.elements.length > 256) return;
  const elements: VanillaElement[] = [];
  for (const raw of entry.elements) {
    if (
      !record(raw) ||
      !vec(raw.from, 3, 64) ||
      !vec(raw.to, 3, 64) ||
      !record(raw.faces)
    )
      return;
    const faces: VanillaElement["faces"] = {};
    for (const side of faceNames) {
      const face = raw.faces[side];
      if (!record(face) || typeof face.texture !== "string") continue;
      const texture = normalizedAsset(
        face.texture.startsWith("#")
          ? entry.textures[face.texture.slice(1)]
          : face.texture,
      );
      if (!texture) continue;
      // The shared grass-face texture already composites this cutout onto the dirt.
      if (texture === "minecraft:block/grass_block_side_overlay") continue;
      faces[side] = {
        texture,
        uv: vec(face.uv, 4, 64)
          ? (face.uv as [number, number, number, number])
          : undefined,
        rotation: [0, 90, 180, 270].some((r) => r === face.rotation)
          ? (face.rotation as number)
          : undefined,
        tintindex:
          typeof face.tintindex === "number" ? face.tintindex : undefined,
      };
    }
    const r = raw.rotation;
    let rotation: VanillaElement["rotation"];
    if (record(r)) {
      if (
        !vec(r.origin, 3, 64) ||
        (r.axis !== "x" && r.axis !== "y" && r.axis !== "z") ||
        typeof r.angle !== "number" ||
        !Number.isFinite(r.angle) ||
        Math.abs(r.angle) > 60
      )
        return;
      rotation = {
        origin: r.origin as [number, number, number],
        axis: r.axis,
        angle: r.angle,
        rescale: r.rescale === true,
      };
    }
    elements.push({
      from: raw.from as [number, number, number],
      to: raw.to as [number, number, number],
      faces,
      rotation,
    });
  }
  if (!elements.some((e) => Object.keys(e.faces).length)) return;
  const { x, y, uvlock } = entry.rotation;
  if (![0, 90, 180, 270].includes(x) || ![0, 90, 180, 270].includes(y)) return;
  return {
    key: `${entry.model}|${x}|${y}|${uvlock}`,
    model: { elements, x, y, uvlock },
  };
}

export function vanillaPlanStates(block: Block, plan?: Plan) {
  const { id } = block;
  const wall = id.endsWith("_wall"),
    fenceOrPane = /_(?:fence|pane)$|^minecraft:iron_bars$/.test(id);
  const redstone = id === "minecraft:redstone_wire";
  const states: Record<string, string> = { facing: "north" };
  if (wall) states.up = "true";
  if (id === "minecraft:bamboo")
    Object.assign(states, { age: "0", leaves: "none" });
  if (id === "minecraft:pale_moss_carpet") states.bottom = "true";
  if (id === "minecraft:pink_petals") states.flower_amount = "1";
  if (id === "minecraft:leaf_litter") states.segment_amount = "1";
  if (wall || fenceOrPane || redstone) {
    for (const [direction, x, z] of [
      ["north", 0, -1],
      ["east", 1, 0],
      ["south", 0, 1],
      ["west", -1, 0],
    ] as const) {
      if (direction in block.states) continue;
      const neighbor = plan?.get(
        blockKey({ x: block.x + x, y: block.y, z: block.z + z }),
      );
      const connects =
        !!neighbor &&
        (redstone
          ? neighbor.id === id
          : !/leaves|flower|poppy|dandelion|water|lava|lantern|_door|_trapdoor/.test(
              neighbor.id,
            ));
      states[direction] = wall
        ? connects
          ? "low"
          : "none"
        : redstone
          ? connects
            ? "side"
            : "none"
          : connects
            ? "true"
            : "false";
    }
  }
  return { ...states, ...block.states };
}

export function vanillaPlanSource(files: VanillaFiles) {
  const resolved = new Map<
    string,
    { parts: VanillaRenderPart[]; particle?: string }
  >();
  return (block: Block, plan?: Plan) => {
    const states = vanillaPlanStates(block, plan);
    const id = `${block.id}|${JSON.stringify(Object.entries(states).sort())}`;
    const previously = resolved.get(id);
    if (previously) return previously;
    const chest = vanillaChest(block.id, block.states);
    const { models } = resolveVanillaBlockstate(block.id, states, files);
    const parts = chest
      ? [chest]
      : models.map(renderPart).filter((part) => part !== undefined);
    const first = parts[0]?.model.elements[0];
    const top = first?.faces.up;
    const particle = chest
      ? undefined
      : block.id === "minecraft:water"
        ? "minecraft:block/water_still|tint"
        : block.id === "minecraft:lava"
          ? "minecraft:block/lava_still"
          : top?.texture
            ? `${top.texture}${top.tintindex != null && top.tintindex >= 0 ? "|tint" : ""}`
            : models
                .map((m) =>
                  normalizedAsset(
                    m.textures.particle ?? Object.values(m.textures)[0],
                  ),
                )
                .find((x) => x !== undefined);
    const baked = { parts, particle };
    if (resolved.size >= 8192) resolved.clear();
    resolved.set(id, baked);
    return baked;
  };
}
