import * as T from "three";
import type { TerrainStyle } from "../world/decorations";
import { defaultPixels, tileSize } from "./defaultPixels";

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

export function terrainMaterial(style: TerrainStyle) {
  const pixels = defaultPixels(`minecraft:${textures[style]}`);
  for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255;
  const map = new T.DataTexture(new Uint8Array(pixels), tileSize, tileSize);
  map.colorSpace = T.SRGBColorSpace;
  map.magFilter = T.NearestFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.needsUpdate = true;
  return new T.MeshLambertMaterial({
    map,
    side: T.DoubleSide,
    flatShading: true,
    // Give coplanar plan faces precedence without shifting world coordinates.
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    clippingPlanes: [],
  });
}
