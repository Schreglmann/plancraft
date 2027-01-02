import * as T from "three";
import type { TerrainBatch, TerrainStyle } from "../world/decorations";
import { blockFaceTile, vanillaFaceTile } from "./models";
import { grassOverlay, isChestAtlas, type LocalTextures } from "./textures";
import { grassId } from "./logFaces";

const textures: Record<TerrainStyle, string> = {
  stone: "stone",
  grass: "grass_block|top",
  dirt: "dirt",
  sand: "sand",
  water: "water",
  wood: "spruce_log",
  leaves: "oak_leaves",
  snow: "snow_block",
  nether: "netherrack",
  light: "spruce_log",
  plant: "oak_leaves",
  trunk: "spruce_log",
};

export function terrainTextureSlot(style: TerrainBatch) {
  if (style === grassOverlay) return grassId;
  return style in textures
    ? `minecraft:${textures[style as TerrainStyle]}`
    : style;
}

export function terrainTexture(style: TerrainBatch, active: LocalTextures) {
  const [original, fallback] = style.split("|fallback:");
  const useOriginal = !!fallback && active.has(original.split("|")[0]);
  const slot = terrainTextureSlot((fallback ?? style) as TerrainBatch);
  const map = new T.CanvasTexture(
    useOriginal
      ? vanillaFaceTile(original, active)
      : blockFaceTile(slot, active),
  );
  map.colorSpace = T.SRGBColorSpace;
  map.magFilter = T.NearestFilter;
  if (
    isChestAtlas(slot) ||
    (useOriginal && original.startsWith("minecraft:entity/"))
  ) {
    // UVs in BlueMap point into the original entity atlas, not a repeated tile.
    map.minFilter = T.NearestFilter;
    map.generateMipmaps = false;
    return map;
  }
  map.minFilter = T.LinearMipmapLinearFilter;
  map.anisotropy = 4;
  map.generateMipmaps = true;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

// Soil on a clipped, open mesh may have no opposing triangle. Keep a
// secondary back face for these materials, not for leaves, plants or props.
export function hasTerrainBackface(style: TerrainBatch) {
  const [original, fallback] = style.split("|fallback:");
  if (fallback) return fallback === "dirt";
  return (
    style === "dirt" ||
    style === grassId ||
    style === grassOverlay ||
    /^minecraft:(?:(?:rooted_|coarse_)?dirt|mud|podzol_side|farmland(?:_moist)?)$/.test(
      original,
    )
  );
}

export function terrainMaterial(map: T.CanvasTexture, side: T.Side) {
  return new T.MeshLambertMaterial({
    map,
    color: 0xd8dfe5,
    side,
    forceSinglePass: true,
    flatShading: true,
    // Give coplanar plan faces precedence without shifting world coordinates.
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    clippingPlanes: [],
  });
}
