import { bounds, type Plan } from "../core/plan";
// Camera positions relative to target. Minecraft +Z is south, +X east.
export const directions = {
  free: [25, 24, 42],
  perspective: [25, 24, 42],
  iso: [1, 1, 1],
  top: [0, 1, 0],
  south: [0, 0, 1],
  north: [0, 0, -1],
  east: [1, 0, 0],
  west: [-1, 0, 0],
} as const;
export type View = keyof typeof directions;
export function frame(plan: Plan, sample: boolean) {
  const { min, max } = bounds([...plan.values()]);
  const dx = max.x - min.x + 1,
    dy = max.y - min.y + 1,
    dz = max.z - min.z + 1;
  // Only apply the example's composition while it still has its original dimensions.
  const demo = sample && dx === 21 && dy === 12 && dz === 17;
  return {
    center: [
      (max.x + min.x) / 2,
      demo ? min.y + 3.55 : (max.y + min.y) / 2,
      (max.z + min.z) / 2,
    ] as const,
    floor: min.y - 0.51,
    scale: demo || !plan.size ? 1 : Math.max(0.35, Math.hypot(dx, dy, dz) / 21),
  };
}
