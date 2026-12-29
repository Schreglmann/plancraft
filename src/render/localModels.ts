import type { Box } from "./models";

export const modelIds = ["minecraft:stone", "minecraft:cobblestone"] as const;
export type ModelId = (typeof modelIds)[number];
export type LocalModels = ReadonlyMap<string, readonly Box[]>;
export const modelByteLimit = 12 * 1024;
const faces = ["down", "up", "north", "south", "west", "east"];

function fields(
  value: unknown,
  keys: readonly string[],
): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
  );
}
function coordinate(value: unknown): value is [number, number, number] {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every((n) => Number.isInteger(n) && n >= 0 && n <= 16)
  );
}

// Inline cuboids and one built-in vanilla template. Never resolve a parent file.
export function parseLocalModel(
  id: ModelId,
  bytes: ArrayBuffer,
): readonly Box[] | undefined {
  if (!modelIds.includes(id) || bytes.byteLength > modelByteLimit) return;
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return;
  }
  if (
    !fields(value, ["textures", "parent"]) &&
    !fields(value, ["textures", "elements"])
  )
    return;
  if (!fields(value.textures, ["all"])) return;
  const path = `block/${id.slice("minecraft:".length)}`;
  if (value.textures.all !== path && value.textures.all !== `minecraft:${path}`)
    return;
  if (Object.hasOwn(value, "parent"))
    return value.parent === "block/cube_all" ||
      value.parent === "minecraft:block/cube_all"
      ? [[1, 1, 1, 0, 0, 0]]
      : undefined;
  if (
    !Array.isArray(value.elements) ||
    !value.elements.length ||
    value.elements.length > 8
  )
    return;
  const boxes: Box[] = [];
  const bounds: {
    from: [number, number, number];
    to: [number, number, number];
  }[] = [];
  for (const element of value.elements) {
    if (!fields(element, ["from", "to", "faces"])) return;
    const { from, to } = element;
    if (
      !coordinate(from) ||
      !coordinate(to) ||
      !from.every((start, axis) => start < to[axis])
    )
      return;
    const sides = element.faces;
    if (
      !fields(sides, faces) ||
      !faces.every((name) => {
        const face = sides[name];
        return fields(face, ["texture"]) && face.texture === "#all";
      })
    )
      return;
    if (
      bounds.some((other) =>
        from.every(
          (start, axis) =>
            start < other.to[axis] && other.from[axis] < to[axis],
        ),
      )
    )
      return;
    bounds.push({ from, to });
    boxes.push([
      (to[0] - from[0]) / 16,
      (to[1] - from[1]) / 16,
      (to[2] - from[2]) / 16,
      (to[0] + from[0] - 16) / 32,
      (to[1] + from[1] - 16) / 32,
      (to[2] + from[2] - 16) / 32,
    ]);
  }
  return boxes;
}
