import { color, short } from "../core/registry";

// Original 16×16 pixel art: integer shapes and seeded variation, no source images.
export const tileSize = 16;
const wood = new Map([
  ["oak", ["b58d50", "735331", "82613c", "bd985d"]],
  ["spruce", ["815b36", "523824", "58412e", "9f754a"]],
  ["dark_oak", ["593b23", "362518", "423021", "795637"]],
]);
const stone = new Map([
  ["stone", "808184"],
  ["andesite", "898886"],
  ["cobblestone", "777877"],
  ["stone_bricks", "848585"],
  ["deepslate_tiles", "42434c"],
  ["bricks", "a05d4b"],
  ["white_terracotta", "d8b8a9"],
]);

// Signed, repeatable 2D variation at different spatial scales.
function noise(x: number, y: number, salt: number) {
  let bits =
    Math.imul(x + 33, 0x165667b1) ^ Math.imul(y + 17, 0x85ebca77) ^ salt;
  bits = Math.imul(bits ^ (bits >>> 15), 0x45d9f3b);
  return ((bits ^ (bits >>> 16)) & 255) / 127.5 - 1;
}

export function defaultPixels(slot: string) {
  const [id, face] = slot.split("|");
  const name = short(id);
  const timber = name.match(
    /^(oak|spruce|dark_oak)_(?:planks|fence|log|door|trapdoor)$/,
  );
  const [board, seam, bark, end] = wood.get(timber?.[1] ?? "") ?? [];
  const minerals = stone.get(name);
  const result = new Uint8ClampedArray(tileSize * tileSize * 4);
  for (let y = 0; y < tileSize; y++) {
    for (let x = 0; x < tileSize; x++) {
      let base = minerals ?? color(id).slice(1),
        tint = noise(x, y, 16) * 7,
        alpha = 255;
      const fleck = noise(x >> 1, y >> 1, 21),
        patch = noise(x >> 2, y >> 2, 66);
      if (name === "dirt" || name === "grass_block") {
        const grass =
          name === "grass_block" &&
          (face === "top" || y < 3 + Math.round(noise(x >> 1, 0, 62) * 2));
        base = grass ? "729a42" : "865d3e";
        tint += fleck * 10 + patch * 12;
        if (!grass && noise(x, y, 34) > 0.88) base = "82756a";
      } else if (board && name.endsWith("_log")) {
        if (face === "end") {
          const radius = Math.max(Math.abs(x - 7), Math.abs(y - 8)) + fleck / 2;
          base = radius > 6.7 ? bark : end;
          tint += radius > 6.7 ? patch * 9 : Math.sin(radius * 2.8) * 16;
        } else {
          const ridge = (x + (patch > 0.45 ? 1 : 0)) % 4;
          base = bark;
          tint +=
            (ridge === 0 ? -16 : ridge === 1 ? 13 : 2) +
            noise(x, y >> 2, 2) * 11;
        }
      } else if (board) {
        base = board;
        tint += noise(x >> 2, y, 35) * 8;
        if (name.endsWith("_door") || name.endsWith("_trapdoor")) {
          const trap = name.endsWith("_trapdoor");
          const inlay = x >= 3 && x <= 12 && y >= 4 && y <= 11;
          if (x === 1 || x === 14 || y === 1 || y === 14) base = seam;
          if (inlay) {
            base = bark;
            if (
              (face === "upper" || trap) &&
              timber?.[1] !== "spruce" &&
              x !== 7 &&
              x !== 8 &&
              y !== 8
            )
              alpha = 0;
          }
          if (face !== "upper" && x >= 11 && x <= 12 && y === 4)
            base = "b49a67";
        } else {
          const course = y >> 2;
          if (y % 4 === 0 || (x + course * 5 + 2) % 16 === 0) base = seam;
          if (y % 4 === 1) tint += 9;
          tint += noise(0, course, 81) * 9;
        }
      } else if (
        name === "bricks" ||
        name === "stone_bricks" ||
        name === "cobblestone" ||
        name === "deepslate_tiles"
      ) {
        const fired = name === "bricks",
          rough = name === "cobblestone",
          roof = name === "deepslate_tiles";
        const height = fired || roof || rough ? 4 : 8;
        const row = (y / height) | 0;
        const course =
          (x +
            (row % 2) * (fired || roof || rough ? 4 : 8) +
            (rough && fleck > 0.25 ? 1 : 0)) &
          15;
        const joint = course % (fired || rough || roof ? 8 : 16) === 0;
        const bed = y % height === (rough && patch > 0.45 ? 1 : 0);
        if (joint || bed) base = fired ? "b1a396" : roof ? "292a33" : "595b5e";
        else
          tint +=
            (y % height === 1 ? 9 : 0) +
            fleck * 9 +
            patch * 9 +
            (course < 8 ? -4 : 4);
      } else if (name === "oak_leaves" || name === "spruce_leaves") {
        base = name === "oak_leaves" ? "607f36" : "3e654d";
        tint += fleck * 22 + patch * 20;
        if (fleck > 0.5 && (x + y) % 3 === 0) tint += 15;
      } else if (
        name === "glass" ||
        name === "glass_pane" ||
        name === "yellow_stained_glass"
      ) {
        const amber = name === "yellow_stained_glass";
        const rim = x === 0 || x === 15 || y === 0 || y === 15;
        const glint = (x + y === 8 || x + y === 11) && x >= 3 && x <= 6;
        base = amber ? (rim ? "bd8d27" : "efc14f") : rim ? "a5c1ca" : "c3e3ed";
        alpha = rim || glint ? 255 : amber ? 130 : 50;
        if (glint) tint += 27;
      } else if (name === "water" || name === "lava") {
        base = name === "water" ? "3376bc" : "d76a21";
        tint += fleck * 9 + Math.sin((y + patch) * 1.6) * 10;
      } else if (name === "lantern") {
        base = x % 6 === 1 || y % 6 === 1 ? "655142" : "eaa64a";
        tint += fleck * 8;
      } else tint += fleck * 9 + patch * 6;

      const rgb = parseInt(base, 16);
      const i = (y * tileSize + x) * 4;
      result[i] = (rgb >> 16) + tint;
      result[i + 1] = ((rgb >> 8) & 255) + tint;
      result[i + 2] = (rgb & 255) + tint;
      result[i + 3] = alpha;
    }
  }
  return result;
}
