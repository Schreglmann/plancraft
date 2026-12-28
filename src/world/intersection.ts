import { Box3, Triangle, Vector3 } from "three";
import { key, type Point, type Plan } from "../core/plan";
import { tileStart } from "./tiles";
import type { Result } from "./cache";
// A positive result is a surface crossing a unit cell, not evidence of its block type.
export function surfaceHits(plan: Plan, origin: Point, tiles: Result[]) {
  const hits = new Map<string, Point>(),
    triangle = new Triangle(),
    box = new Box3(),
    bounds = new Box3();
  const vertices = [triangle.a, triangle.b, triangle.c],
    offset = new Vector3();
  let remaining = 1500000;
  for (const { positions, tile } of tiles) {
    offset.set(
      tileStart(tile.x) - origin.x,
      -origin.y,
      tileStart(tile.z) - origin.z,
    );
    for (let i = 0; i < positions.length; i += 9) {
      for (let j = 0; j < 3; j++)
        vertices[j].fromArray(positions, i + 3 * j).add(offset);
      bounds.setFromPoints(vertices);
      for (let x = Math.floor(bounds.min.x); x <= Math.floor(bounds.max.x); x++)
        for (
          let y = Math.floor(bounds.min.y);
          y <= Math.floor(bounds.max.y);
          y++
        )
          for (
            let z = Math.floor(bounds.min.z);
            z <= Math.floor(bounds.max.z);
            z++
          ) {
            if (--remaining < 0)
              return { hits: [...hits.values()], limited: true };
            const p = { x, y, z },
              k = key(p);
            if (!plan.has(k) || hits.has(k)) continue;
            box.min.set(x + 0.0001, y + 0.0001, z + 0.0001);
            box.max.set(x + 0.9999, y + 0.9999, z + 0.9999);
            if (box.intersectsTriangle(triangle)) hits.set(k, p);
          }
    }
  }
  return { hits: [...hits.values()], limited: false };
}
