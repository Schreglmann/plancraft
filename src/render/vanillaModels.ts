export type VanillaFiles = {
  blockstates: ReadonlyMap<string, string>;
  models: ReadonlyMap<string, string>;
};
export type VanillaRotation = { x: number; y: number; uvlock: boolean };
export type VanillaResolvedModel = {
  model: string;
  rotation: VanillaRotation;
  textures: Readonly<Record<string, string>>;
  forceTranslucent?: readonly string[];
  unresolvedTextures?: readonly string[];
  elements?: readonly unknown[];
};
export type VanillaResolution = {
  models: readonly VanillaResolvedModel[];
  textures: readonly string[];
  unsupported: boolean;
  reason?: string;
};
const unsupported = (reason: string): VanillaResolution => ({
  models: [],
  textures: [],
  unsupported: true,
  reason,
});
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
function choice(value: unknown): Record<string, unknown> | undefined {
  if (Array.isArray(value)) return value.length ? choice(value[0]) : undefined;
  return object(value) ? value : undefined;
}
function matches(
  condition: unknown,
  props: Readonly<Record<string, string>>,
): boolean {
  if (condition === undefined) return true;
  if (!object(condition)) return false;
  return Object.entries(condition).every(([key, value]) => {
    if (key === "OR")
      return Array.isArray(value) && value.some((part) => matches(part, props));
    if (key === "AND")
      return (
        Array.isArray(value) && value.every((part) => matches(part, props))
      );
    const expected = typeof value === "string" ? value.split("|") : [];
    return expected.includes(props[key] ?? "false");
  });
}
function resolveModel(
  modelId: string,
  rotation: VanillaRotation,
  files: VanillaFiles,
): VanillaResolvedModel | undefined {
  const textures: Record<string, string> = {};
  const forceTranslucent: string[] = [];
  let elements: readonly unknown[] | undefined;
  let current = modelId.includes(":") ? modelId : `minecraft:${modelId}`;
  const visited = new Set<string>();
  for (let depth = 0; current && depth < 32; depth++) {
    if (visited.has(current)) return;
    visited.add(current);
    const raw = files.models.get(current);
    if (!raw) return;
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      return;
    }
    if (!object(data)) return;
    if (object(data.textures)) {
      for (const [key, val] of Object.entries(data.textures)) {
        const sprite =
          typeof val === "string"
            ? val
            : object(val) && typeof val.sprite === "string"
              ? val.sprite
              : undefined;
        if (!(key in textures) && sprite) textures[key] = sprite;
        if (object(val) && val.force_translucent === true)
          forceTranslucent.push(key);
      }
    }
    if (!elements && Array.isArray(data.elements)) elements = data.elements;
    if (typeof data.parent !== "string") break;
    if (data.parent.startsWith("builtin/")) break;
    current = data.parent.includes(":")
      ? data.parent
      : `minecraft:${data.parent}`;
  }
  if (current && !visited.has(current)) return;
  const resolved: Record<string, string> = {};
  const unresolvedTextures: string[] = [];
  const resolveTexture = (
    key: string,
    trail = new Set<string>(),
  ): string | undefined => {
    if (trail.has(key)) return;
    trail.add(key);
    const binding = textures[key];
    if (!binding) return;
    if (!binding.startsWith("#")) return binding;
    return resolveTexture(binding.slice(1), trail);
  };
  for (const key of Object.keys(textures)) {
    const value = resolveTexture(key);
    if (!value) {
      resolved[key] = `#${key}`;
      unresolvedTextures.push(key);
    } else resolved[key] = value;
  }
  return {
    model: modelId,
    rotation,
    textures: resolved,
    ...(forceTranslucent.length ? { forceTranslucent } : {}),
    ...(unresolvedTextures.length ? { unresolvedTextures } : {}),
    ...(elements ? { elements } : {}),
  };
}
export function resolveVanillaBlockstate(
  block: string,
  properties: Readonly<Record<string, string>>,
  files: VanillaFiles,
): VanillaResolution {
  const path = block.includes(":") ? block : `minecraft:${block}`;
  const raw = files.blockstates.get(path);
  if (!raw) return unsupported("missing blockstate");
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return unsupported("invalid blockstate JSON");
  }
  if (!object(data)) return unsupported("invalid blockstate root");
  const selected: { apply: unknown; rotation: VanillaRotation }[] = [];
  if (object(data.variants)) {
    const entries = Object.entries(data.variants);
    const requested = Object.keys(properties)
      .sort()
      .map((key) => `${key}=${properties[key]}`)
      .join(",");
    const parsed = entries.map(([key, spec], order) => ({
      key,
      spec,
      order,
      pairs: key ? key.split(",").map((pair) => pair.split("=")) : [],
    }));
    const exact = parsed.find((entry) => entry.key === requested);
    const partial = parsed
      .filter(
        (entry) =>
          entry.pairs.length &&
          entry.pairs.every(
            ([key, value]) =>
              properties[key] === undefined || properties[key] === value,
          ),
      )
      .sort(
        (a, b) =>
          b.pairs.filter(([key]) => properties[key] !== undefined).length -
            a.pairs.filter(([key]) => properties[key] !== undefined).length ||
          b.pairs.length - a.pairs.length ||
          a.order - b.order,
      )[0];
    const variant =
      exact ??
      partial ??
      parsed.find((entry) => entry.key === "") ??
      (Object.keys(properties).length ? undefined : parsed[0]);
    if (variant) {
      const spec = choice(variant.spec);
      if (!spec || typeof spec.model !== "string")
        return unsupported("invalid variant model");
      selected.push({
        apply: spec,
        rotation: {
          x: typeof spec.x === "number" ? spec.x : 0,
          y: typeof spec.y === "number" ? spec.y : 0,
          uvlock: spec.uvlock === true,
        },
      });
    }
  }
  if (Array.isArray(data.multipart)) {
    for (const part of data.multipart) {
      if (!object(part) || !matches(part.when, properties)) continue;
      const spec = choice(part.apply);
      if (!spec || typeof spec.model !== "string")
        return unsupported("invalid multipart model");
      selected.push({
        apply: spec,
        rotation: {
          x: typeof spec.x === "number" ? spec.x : 0,
          y: typeof spec.y === "number" ? spec.y : 0,
          uvlock: spec.uvlock === true,
        },
      });
    }
  }
  if (!selected.length) return unsupported("no matching variant or multipart");
  const models: VanillaResolvedModel[] = [];
  for (const entry of selected) {
    const spec = entry.apply as Record<string, unknown>;
    const resolved = resolveModel(spec.model as string, entry.rotation, files);
    if (!resolved) return unsupported(`unresolvable model: ${spec.model}`);
    models.push(resolved);
  }
  const textures = [
    ...new Set(
      models
        .flatMap((model) => Object.values(model.textures))
        .filter((value) => !value.startsWith("#"))
        .map((value) => (value.includes(":") ? value : `minecraft:${value}`)),
    ),
  ].sort();
  return { models, textures, unsupported: false };
}
