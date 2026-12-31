import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";

export const faceNames = [
  "down",
  "up",
  "north",
  "south",
  "west",
  "east",
] as const;
export type VanillaFaceDirection = (typeof faceNames)[number];
type Vec = readonly [number, number, number];
type UV = readonly [number, number, number, number];
export type VanillaElement = {
  from: Vec;
  to: Vec;
  rotation?: {
    origin: Vec;
    axis: "x" | "y" | "z";
    angle: number;
    rescale?: boolean;
  };
  faces: Partial<
    Record<
      VanillaFaceDirection,
      { texture: string; uv?: UV; rotation?: number; tintindex?: number }
    >
  >;
};
export type VanillaGeometryModel = {
  elements: readonly VanillaElement[];
  x?: number;
  y?: number;
  uvlock?: boolean;
};

export type VanillaRenderPart = {
  key: string;
  model: VanillaGeometryModel;
};
export function vanillaChest(
  id: string,
  states: Readonly<Record<string, string>>,
): VanillaRenderPart | undefined {
  const kind =
    id === "minecraft:chest"
      ? "normal"
      : id === "minecraft:trapped_chest"
        ? "trapped"
        : id === "minecraft:ender_chest"
          ? "ender"
          : undefined;
  if (!kind) return;
  const half = kind === "ender" ? "single" : states.type;
  const suffix = half === "left" || half === "right" ? `_${half}` : "";
  const texture = `minecraft:entity/chest/${kind}${suffix}`;
  const y =
    ({ north: 0, east: 90, south: 180, west: 270 } as Record<string, number>)[
      states.facing
    ] ?? 0;
  const part = (from: Vec, to: Vec, u: number, v: number): VanillaElement => {
    const [w, h, d] = to.map((n, i) => n - from[i]);
    const rect = (a: number, b: number, c: number, e: number) => ({
      texture,
      uv: [(u + a) / 4, (v + b) / 4, (u + c) / 4, (v + e) / 4] as UV,
    });
    return {
      from,
      to,
      faces: {
        west: rect(0, d, d, d + h),
        north: rect(d, d, d + w, d + h),
        east: rect(d + w, d, 2 * d + w, d + h),
        south: rect(2 * d + w, d, 2 * d + 2 * w, d + h),
        up: rect(d, 0, d + w, d),
        down: rect(d + w, 0, d + 2 * w, d),
      },
    };
  };
  const min = half === "left" ? 0 : 1,
    max = half === "right" ? 16 : 15;
  const lockX = half === "left" ? 0 : half === "right" ? 15 : 7;
  return {
    key: `${texture}|${y}`,
    model: {
      y,
      elements: [
        part([min, 0, 1], [max, 10, 15], 0, 19),
        part([min, 10, 1], [max, 14, 15], 0, 0),
        part([lockX, 8, 0], [lockX + (suffix ? 1 : 2), 12, 2], 0, 0),
      ],
    },
  };
}

// Four vertices in image order: upper-left, lower-left, upper-right, lower-right.
function corners(
  face: VanillaFaceDirection,
  [a, b, c]: Vec,
  [d, e, f]: Vec,
): Vec[] {
  switch (face) {
    case "down":
      return [
        [a, b, f],
        [a, b, c],
        [d, b, f],
        [d, b, c],
      ];
    case "up":
      return [
        [a, e, c],
        [a, e, f],
        [d, e, c],
        [d, e, f],
      ];
    case "north":
      return [
        [d, e, c],
        [d, b, c],
        [a, e, c],
        [a, b, c],
      ];
    case "south":
      return [
        [a, e, f],
        [a, b, f],
        [d, e, f],
        [d, b, f],
      ];
    case "west":
      return [
        [a, e, c],
        [a, b, c],
        [a, e, f],
        [a, b, f],
      ];
    case "east":
      return [
        [d, e, f],
        [d, b, f],
        [d, e, c],
        [d, b, c],
      ];
  }
}
function defaultUV(
  face: VanillaFaceDirection,
  [a, b, c]: Vec,
  [d, e, f]: Vec,
): UV {
  switch (face) {
    case "down":
      return [a, 16 - f, d, 16 - c];
    case "up":
      return [a, c, d, f];
    case "north":
      return [16 - d, 16 - e, 16 - a, 16 - b];
    case "south":
      return [a, 16 - e, d, 16 - b];
    case "west":
      return [c, 16 - e, f, 16 - b];
    case "east":
      return [16 - f, 16 - e, 16 - c, 16 - b];
  }
}
const axes = {
  x: new Vector3(1, 0, 0),
  y: new Vector3(0, 1, 0),
  z: new Vector3(0, 0, 1),
};
const rad = Math.PI / 180;
const imageOrder = [0, 1, 3, 2];
const unit = [0, 0, 0] as const,
  faceSize = [16, 16, 16] as const;
function rotate(vert: Vector3, x: number, y: number) {
  return vert.applyAxisAngle(axes.x, -x * rad).applyAxisAngle(axes.y, -y * rad);
}
function faceNormal(points: readonly Vector3[]) {
  return points[1]
    .clone()
    .sub(points[0])
    .cross(points[2].clone().sub(points[0]))
    .normalize();
}
function uvOrderForRotation(face: VanillaFaceDirection, x: number, y: number) {
  const reference = corners(face, unit, faceSize).map((p) =>
    rotate(new Vector3(...p).subScalar(8), x, y),
  );
  const normal = faceNormal(reference);
  for (const candidate of faceNames) {
    const target = corners(candidate, unit, faceSize).map((p) =>
      new Vector3(...p).subScalar(8),
    );
    if (faceNormal(target).dot(normal) > 0.999)
      return reference.map((p) =>
        target.findIndex((q) => p.distanceToSquared(q) < 1e-6),
      );
  }
  return [0, 1, 2, 3];
}

export function bakeVanillaGeometry(model: VanillaGeometryModel) {
  const buckets = new Map<
    string,
    { xyz: number[]; uv: number[]; index: number[] }
  >();
  for (const element of model.elements) {
    for (const side of faceNames) {
      const face = element.faces[side];
      if (!face) continue;
      const key =
        face.tintindex == null || face.tintindex < 0
          ? face.texture
          : `${face.texture}|tint`;
      const batch = buckets.get(key) ?? { xyz: [], uv: [], index: [] };
      const base = batch.xyz.length / 3;
      const [u0, v0, u1, v1] =
        face.uv ?? defaultUV(side, element.from, element.to);
      const uv = [
        [u0, v0],
        [u0, v1],
        [u1, v0],
        [u1, v1],
      ];
      const shift = Math.round((face.rotation ?? 0) / 90);
      const rotation = element.rotation;
      const locked = model.uvlock
        ? uvOrderForRotation(side, model.x ?? 0, model.y ?? 0)
        : undefined;
      corners(side, element.from, element.to).forEach((point, i) => {
        const v = new Vector3(...point);
        if (rotation) {
          const origin = new Vector3(...rotation.origin),
            axis = axes[rotation.axis];
          v.sub(origin).applyAxisAngle(axis, rotation.angle * rad);
          if (rotation.rescale) {
            const f = 1 / Math.cos(rotation.angle * rad);
            v.multiply(
              new Vector3(axis.x ? 1 : f, axis.y ? 1 : f, axis.z ? 1 : f),
            );
          }
          v.add(origin);
        }
        rotate(v.subScalar(8).divideScalar(16), model.x ?? 0, model.y ?? 0);
        batch.xyz.push(v.x, v.y, v.z);
        const corner = locked?.[i] ?? i;
        const [u, vv] =
          uv[imageOrder[(imageOrder.indexOf(corner) + shift + 4) % 4]];
        batch.uv.push(u / 16, 1 - vv / 16);
      });
      batch.index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      buckets.set(key, batch);
    }
  }
  return new Map(
    [...buckets].map(([key, data]) => {
      const geo = new BufferGeometry();
      geo.setAttribute("position", new Float32BufferAttribute(data.xyz, 3));
      geo.setAttribute("uv", new Float32BufferAttribute(data.uv, 2));
      geo.setIndex(data.index);
      geo.computeVertexNormals();
      return [key, geo];
    }),
  );
}
