import { key, type Point, type Plan } from "./plan";
export type Zone = { kind: "dig" | "clear"; min: Point; max: Point };
function validate(z: Zone) {
  if (z.kind !== "dig" && z.kind !== "clear") throw Error("Ungültiger Bereich");
  let cells = 1;
  for (const axis of ["x", "y", "z"] as const) {
    const a = z.min[axis],
      b = z.max[axis];
    if (
      !Number.isSafeInteger(a) ||
      !Number.isSafeInteger(b) ||
      Math.max(Math.abs(a), Math.abs(b)) > 35000000 ||
      a > b
    )
      throw Error("Ecken aufsteigend als ganzzahlige XYZ eingeben");
    cells *= b - a + 1;
  }
  return cells;
}
export function zones(input: Zone[]): Zone[] {
  if (
    !Array.isArray(input) ||
    input.length > 128 ||
    input.reduce((n, z) => n + validate(z), 0) > 100000
  )
    throw Error("Maximal 128 Bereiche mit zusammen 100.000 Zellen");
  return input.map(({ kind, min, max }) => ({
    kind,
    min: { x: min.x, y: min.y, z: min.z },
    max: { x: max.x, y: max.y, z: max.z },
  }));
}
export function addZone(input: Zone[], z: Zone) {
  return zones([...input, z]);
}
export function analyze(input: Zone[], plan: Plan) {
  const dig = new Set<string>(),
    clear = new Set<string>(),
    conflicts: Point[] = [];
  for (const { kind, min, max } of zones(input)) {
    for (let y = min.y; y <= max.y; y++)
      for (let z = min.z; z <= max.z; z++)
        for (let x = min.x; x <= max.x; x++) {
          const p = { x, y, z },
            k = key(p);
          if (kind === "dig") dig.add(k);
          else if (!clear.has(k)) {
            clear.add(k);
            if (plan.has(k)) conflicts.push(p);
          }
        }
  }
  return { requested: dig.size, clear: clear.size, conflicts, actual: null };
}
