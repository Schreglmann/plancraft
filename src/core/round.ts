import type { Point } from "./plan";

// Called after applyOps has validated the inclusive box and reserved its work budget.
export function roundMask(
  op: "draw_circle" | "draw_sphere",
  a: Point,
  b: Point,
  solid: unknown,
) {
  if (solid !== undefined && typeof solid !== "boolean")
    throw Error("solid muss ein Wahrheitswert sein");
  const sizes = [b.x - a.x + 1, b.y - a.y + 1, b.z - a.z + 1].filter(
    (n) => n > 1,
  );
  const diameter = sizes[0];
  const circle = op === "draw_circle";
  if (sizes.length !== (circle ? 2 : 3) || !sizes.every((n) => n === diameter))
    throw Error(
      circle
        ? "Kreis: Quadrat in einer Ebene wählen."
        : "Kugel: Würfel mit gleichen Kanten ab zwei Blocks wählen.",
    );
  const radius2 = diameter ** 2;
  return (x: number, y: number, z: number) => {
    // Doubled offsets keep half-block centers exact for even diameters.
    const u = Math.abs(2 * x - a.x - b.x),
      v = Math.abs(2 * y - a.y - b.y),
      w = Math.abs(2 * z - a.z - b.z);
    const distance2 = u * u + v * v + w * w;
    if (distance2 > radius2) return false;
    // The farthest axial neighbor increases the largest active component by two.
    return solid === true || distance2 + 4 * (Math.max(u, v, w) + 1) > radius2;
  };
}
