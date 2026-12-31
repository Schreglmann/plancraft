import type { DecodedTile } from "./tiles";
import type { TerrainBatch, TerrainStyle } from "./decorations";
import type { TextureSlot } from "../render/textures";

export type TerrainCategory = "plants" | "lights" | "trees" | "underground";
export function hiddenTerrainCategories(land: {
  hiddenCategories?: TerrainCategory[];
}): TerrainCategory[] {
  // Old saves only carried coarse defaults, not explicit per-category choices.
  return land.hiddenCategories ?? [];
}

export function surfaceBatches(
  {
    positions,
    groups,
    sunlight,
    uv: nativeUV,
  }: Omit<DecodedTile, "groups"> & Partial<Pick<DecodedTile, "groups">>,
  materials: readonly TerrainStyle[],
  surfaceOnly: boolean,
  hiddenCategories: readonly ("plants" | "lights" | "trees" | "underground")[],
  slots: readonly (TextureSlot | null)[] = [],
  assets: readonly (string | null)[] = [],
) {
  const count = positions.length / 9;
  const hidePlants = hiddenCategories.includes("plants");
  const hideLights = hiddenCategories.includes("lights");
  const hideTrees = hiddenCategories.includes("trees");
  const styles: TerrainStyle[] = Array(count).fill("stone");
  const faces: (TextureSlot | null)[] = Array(count).fill(null);
  const originals: (string | null)[] = Array(count).fill(null);
  for (const { material, start, count } of groups ?? []) {
    styles.fill(materials[material] ?? "stone", start / 3, (start + count) / 3);
    faces.fill(slots[material] ?? null, start / 3, (start + count) / 3);
    originals.fill(assets[material] ?? null, start / 3, (start + count) / 3);
  }

  // PRBM has no block identities. Treat unstripped logs under a nearby canopy
  // as possible tree trunks; leave standalone timber and all plans untouched.
  const canopy = new Float32Array(34 * 34).fill(-Infinity);
  const coord = (i: number, axis: number) =>
    (positions[i * 9 + axis] +
      positions[i * 9 + 3 + axis] +
      positions[i * 9 + 6 + axis]) /
    3;
  const leafCell = (x: number, z: number) =>
    x >= -1 && x <= 32 && z >= -1 && z <= 32 ? (z + 1) * 34 + x + 1 : -1;
  const roof = new Float32Array(34 * 34).fill(-Infinity);
  const topCell = (i: number) =>
    leafCell(Math.floor(coord(i, 0)), Math.floor(coord(i, 2)));
  if (surfaceOnly) {
    for (let i = 0; i < count; i++) {
      const style = styles[i];
      if (
        style === "water" ||
        style === "plant" ||
        style === "light" ||
        style === "leaves" ||
        style === "trunk"
      )
        continue;
      const p = i * 9;
      const area =
        (positions[p + 3] - positions[p]) *
          (positions[p + 8] - positions[p + 2]) -
        (positions[p + 6] - positions[p]) *
          (positions[p + 5] - positions[p + 2]);
      if (Math.abs(area) < 0.001) continue;
      const cell = topCell(i);
      if (cell >= 0) roof[cell] = Math.max(roof[cell], coord(i, 1));
    }
  }
  if (hideTrees)
    for (let i = 0; i < count; i++) {
      if (styles[i] !== "leaves") continue;
      const cell = topCell(i);
      if (cell >= 0) canopy[cell] = Math.max(canopy[cell], coord(i, 1));
    }
  function beneathCanopy(i: number) {
    const x = Math.floor(coord(i, 0)),
      y = coord(i, 1),
      z = Math.floor(coord(i, 2));
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const top = canopy[leafCell(x + dx, z + dz)];
        if (top >= y - 0.5 && top <= y + 16) return true;
      }
    return false;
  }
  const triangles = new Map<TerrainBatch, number[]>();
  const seenFaces = new Set<string>();
  for (let i = 0; i < count; i++) {
    const s = styles[i];
    if (
      (hidePlants && s === "plant") ||
      (hideLights && s === "light") ||
      (hideTrees && (s === "leaves" || (s === "trunk" && beneathCanopy(i))))
    )
      continue;
    if (
      surfaceOnly &&
      sunlight &&
      Math.max(sunlight[i * 3], sunlight[i * 3 + 1], sunlight[i * 3 + 2]) <
        12 &&
      // Fluid and light-source models can report zero even in open sky.
      !(
        (s === "water" || s === "light") &&
        coord(i, 1) >= (roof[topCell(i)] ?? Infinity) - 0.5
      )
    )
      continue;
    // Older tiles without a skylight channel use their local upper envelope.
    if (
      surfaceOnly &&
      !sunlight &&
      coord(i, 1) < (roof[topCell(i)] ?? -Infinity) - 1
    )
      continue;
    const vertices = [0, 3, 6].map((offset) =>
      [0, 1, 2].map((axis) => positions[i * 9 + offset + axis]).join(","),
    );
    const [a, b, c] = vertices;
    // Preserve native faces with opposite winding; the back-face test will choose
    // the correct one regardless of which material came first in the catalogue.
    const parity = (Number(a > b) + Number(a > c) + Number(b > c)) % 2;
    const faceKey = vertices.sort().join("|") + (nativeUV ? `:${parity}` : "");
    if (seenFaces.has(faceKey)) continue;
    seenFaces.add(faceKey);
    const original = originals[i];
    const fallback =
      s === "trunk" || s === "light" ? "wood" : s === "plant" ? "leaves" : s;
    const tint =
      original &&
      (s === "leaves" ||
        original === "minecraft:block/water_still" ||
        /\/(?:grass_block_top|short_grass|tall_grass_(?:top|bottom)|fern|large_fern_(?:top|bottom)|vine)$/.test(
          original,
        ))
        ? "|tint"
        : "";
    const style: TerrainBatch =
      faces[i] ??
      (original ? `${original}${tint}|fallback:${fallback}` : fallback);
    const batch = triangles.get(style) ?? [];
    batch.push(i * 9);
    triangles.set(style, batch);
  }
  return new Map(
    [...triangles].map(([style, offsets]) => {
      const points = new Float32Array(offsets.length * 9);
      const uv = new Float32Array(offsets.length * 6);
      offsets.forEach((start, i) => {
        points.set(positions.subarray(start, start + 9), i * 9);
        if (nativeUV) {
          const begin = (start / 9) * 6;
          // BlueMap measures v down from the PNG's top; CanvasTexture uses v up.
          for (let j = 0; j < 6; j += 2) {
            uv[i * 6 + j] = nativeUV[begin + j];
            uv[i * 6 + j + 1] = 1 - nativeUV[begin + j + 1];
          }
          return;
        }
        const ax = positions[start + 3] - positions[start];
        const ay = positions[start + 4] - positions[start + 1];
        const az = positions[start + 5] - positions[start + 2];
        const bx = positions[start + 6] - positions[start];
        const by = positions[start + 7] - positions[start + 1];
        const bz = positions[start + 8] - positions[start + 2];
        const nx = Math.abs(ay * bz - az * by),
          ny = Math.abs(az * bx - ax * bz),
          nz = Math.abs(ax * by - ay * bx);
        for (let j = 0; j < 3; j++) {
          const p = start + 3 * j;
          uv[i * 6 + 2 * j] = positions[p + (nx > ny && nx > nz ? 2 : 0)];
          uv[i * 6 + 2 * j + 1] = positions[p + (ny >= nx && ny >= nz ? 2 : 1)];
        }
      });
      return [style, { positions: points, uv }];
    }),
  );
}
