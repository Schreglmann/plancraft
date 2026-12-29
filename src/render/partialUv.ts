import { BoxGeometry } from "three";
import type { Box } from "./models";

// Keep a unit cube for instance transforms and picking. Project only UVs
// back onto the full voxel, preserving Three.js's six face orientations.
export function partialBoxGeometry([w, h, d, x, y, z]: Box) {
  const geometry = new BoxGeometry();
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < position.count; i++) {
    const px = x + w * position.getX(i);
    const py = y + h * position.getY(i);
    const pz = z + d * position.getZ(i);
    const nx = normal.getX(i),
      ny = normal.getY(i),
      nz = normal.getZ(i);
    uv.setXY(
      i,
      0.5 + (nx ? -nx * pz : nz < 0 ? -px : px),
      0.5 + (ny ? -ny * pz : py),
    );
  }
  return geometry;
}
