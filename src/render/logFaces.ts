import { BoxGeometry, Matrix4, Vector3 } from "three";

export const logIds = [
  "minecraft:oak_log",
  "minecraft:spruce_log",
  "minecraft:dark_oak_log",
] as const;
export type LogId = (typeof logIds)[number];
export type LogAxis = "x" | "y" | "z";
const supported = new Set<string>(logIds);
export function isLog(id: string): id is LogId {
  return supported.has(id);
}
export function logAxis(
  id: string,
  value: string | undefined,
): LogAxis | undefined {
  if (!isLog(id)) return undefined;
  return value === "x" || value === "z" ? value : "y";
}

// Atlas: bark on the left, end grain on the right. Rotate the exact
// axis-aligned geometry, not instance transforms: picking uses face normals.
export function logGeometry(axis: LogAxis) {
  const geometry = new BoxGeometry();
  const normals = geometry.getAttribute("normal");
  const uvs = geometry.getAttribute("uv");
  for (let i = 0; i < uvs.count; i++) {
    const offset = normals.getY(i) ? 0.5 : 0;
    uvs.setX(i, offset + 0.0005 + uvs.getX(i) * 0.499);
  }
  if (axis === "x")
    geometry.applyMatrix4(
      new Matrix4().makeBasis(
        new Vector3(0, -1, 0),
        new Vector3(1, 0, 0),
        new Vector3(0, 0, 1),
      ),
    );
  if (axis === "z")
    geometry.applyMatrix4(
      new Matrix4().makeBasis(
        new Vector3(1, 0, 0),
        new Vector3(0, 0, 1),
        new Vector3(0, -1, 0),
      ),
    );
  return geometry;
}
