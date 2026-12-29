import { directions, type View } from "./framing";
type Vector = [number, number, number];
export type Bookmark = {
  angle: View;
  position: Vector;
  target: Vector;
  zoom: number;
  scale: number;
};
function vector(v: unknown): v is Vector {
  return (
    Array.isArray(v) &&
    v.length === 3 &&
    [0, 1, 2].every((i) => Number.isFinite(v[i]) && Math.abs(v[i]) <= 1e10)
  );
}
function read(raw: unknown): Bookmark | null {
  if (!raw || typeof raw !== "object") return null;
  const { angle, position, target, zoom, scale } = raw as Partial<Bookmark>;
  if (
    typeof angle !== "string" ||
    !Object.hasOwn(directions, angle) ||
    !vector(position) ||
    !vector(target) ||
    typeof scale !== "number" ||
    !(scale >= 0.35 && scale <= 6e6) ||
    typeof zoom !== "number" ||
    !(zoom >= 0.28 && zoom <= 16 * Math.max(scale, 1)) ||
    (angle === "perspective" && zoom !== 1)
  )
    return null;
  const distance = Math.hypot(...position.map((n, i) => n - target[i]));
  if (distance < 0.1 || distance > 500 * Math.max(scale, 1)) return null;
  return { angle, position, target, zoom, scale };
}
export function readBookmarks(raw: unknown) {
  return Array.from({ length: 3 }, (_, i) =>
    Array.isArray(raw) ? read(raw[i]) : null,
  );
}
