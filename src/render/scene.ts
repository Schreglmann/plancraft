import type { Bookmark } from "./bookmarks";
import type { Zone } from "../core/space";
import type { Landscape } from "../world/World";
import { tileStart, terrainCrop, terrainOpacity } from "../world/tiles";
import { hiddenTerrainCategories, surfaceBatches } from "../world/surface";
import type { TerrainBatch } from "../world/decorations";
import {
  hasTerrainBackface,
  terrainMaterial,
  terrainTexture,
  terrainTextureSlot,
} from "./terrainMaterial";
import type { Point } from "../core/plan";
import { MAX_EDITOR_SELECTION } from "../core/edit";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { directions, frame, type View } from "./framing";
import { key, type Block, type Plan } from "../core/plan";
import { stamp, matches } from "../core/materials";
import { exposed } from "./surface";
import {
  doorTextureSlot,
  isTexturedDoor,
  isTexturedTrapdoor,
  type LocalTextures,
} from "./textures";
import {
  grassGeometry,
  grassId,
  logAxis,
  logGeometry,
  type LogAxis,
} from "./logFaces";
import {
  blockTexture,
  material,
  materialTextureSlots,
  layers,
  surfaceMaterialId,
  isCrossedPlant,
  type Box,
} from "./models";
import { partialBoxGeometry } from "./partialUv";
import { touchTwist } from "./touchTwist";
import type { LocalModels } from "./localModels";
import { bakeVanillaGeometry, type VanillaRenderPart } from "./vanillaGeometry";
export type VanillaRenderSource = (
  block: Block,
  plan: Plan,
) => {
  parts: readonly VanillaRenderPart[];
  particle?: string;
};
import { vanillaAssetKey } from "./vanillaAssetWire";
export function scene(
  el: HTMLCanvasElement,
  initial: Plan,
  sample: boolean,
  requestAssets?: (keys: Set<string>) => void,
) {
  let scale = 1,
    current: View = "free";
  const renderer = new T.WebGLRenderer({
    canvas: el,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const world = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 500),
    lens = new T.PerspectiveCamera(40, 1, 0.05, 500);
  let camera: T.OrthographicCamera | T.PerspectiveCamera = ortho;
  const controls = new OrbitControls<typeof ortho | typeof lens>(camera, el);
  const stopTwist = touchTwist(el, (angle) => {
    if (controls.enabled && controls.enableRotate) controls.rotateLeft(-angle);
  });
  const lensDistance = () => 40 * scale;
  controls.maxPolarAngle = Math.PI / 2;
  controls.minZoom = 0.28;

  const sun = new T.DirectionalLight(0xffefd7, 2.1);
  sun.position.set(-6, 11, 7);
  const grid = new T.GridHelper(81, 81, 0x617381, 0x526372);

  grid.material.transparent = true;
  grid.material.opacity = 0.29;
  world.add(grid, sun, new T.HemisphereLight(0xf6faff, 0xb6b8cf, 1.98));
  const proposal = new T.Group();
  world.add(proposal);
  const geometry = new T.BoxGeometry(),
    grass = grassGeometry(),
    mats = new Map<string, T.MeshLambertMaterial>();
  const logGeometries = new Map<LogAxis, T.BoxGeometry>();
  const partialGeometries = new Map<string, T.BufferGeometry>();
  const vanillaGeometries = new Map<
    string,
    ReturnType<typeof bakeVanillaGeometry>
  >();
  let vanillaSource: VanillaRenderSource | undefined;
  const noModels: LocalModels = new Map();
  let previousModels = noModels;
  function boxGeometry(
    axis: LogAxis | undefined,
    variant: string | undefined,
    box: Box,
  ) {
    if (axis) {
      if (!logGeometries.has(axis)) logGeometries.set(axis, logGeometry(axis));
      return logGeometries.get(axis)!;
    }
    if (variant) {
      if (!partialGeometries.has(variant)) {
        const plantAngle = variant.startsWith("plant:")
          ? Number(variant.slice("plant:".length))
          : undefined;
        const geo =
          plantAngle === undefined
            ? partialBoxGeometry(box)
            : new T.PlaneGeometry(1, 1).rotateY(plantAngle);
        partialGeometries.set(variant, geo);
      }
      return partialGeometries.get(variant)!;
    }
    return geometry;
  }
  let raster: Plan | undefined;
  let textures: LocalTextures = new Map();
  const meshes = new Map<T.InstancedMesh, Block[]>();
  const draw = () => {
    // OrbitControls nudges the poles. Keep an exact, north-up raster even for tall plans.
    if (current === "top") {
      camera.position.x = controls.target.x;
      camera.position.z = controls.target.z;
      camera.rotation.set(-Math.PI / 2, 0, 0);
    }
    renderer.render(world, camera);
    el.dataset.ready = "true";
    el.parentElement?.style.setProperty(
      "--angle",
      (current === "top" ? 0 : controls.getAzimuthalAngle()) + "rad",
    );
  };
  const resize = () => {
    const w = el.clientWidth,
      h = el.clientHeight;
    if (!w || !h) return;
    const half = scale * Math.max(14, (15.8 * h) / w);
    if (camera === lens) {
      lens.aspect = w / h;
      // Match the orthographic frame at the target, preserving dolly distance on resize.
      lens.fov = T.MathUtils.radToDeg(2 * Math.atan(half / lensDistance()));
    } else {
      ortho.left = (-half * w) / h;
      ortho.right = -ortho.left;
      ortho.top = half;
      ortho.bottom = -half;
    }
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    draw();
  };
  function view(preset: View, plan: Plan, saved?: Bookmark) {
    const framing = frame(plan, sample);
    current = preset;
    scale = saved?.scale ?? framing.scale;
    const distance = Math.max(1, scale);
    camera = preset === "perspective" ? lens : ortho;
    controls.object = camera;
    controls.minDistance = camera === lens ? 0.35 : 0;
    controls.maxDistance = camera === lens ? lensDistance() * 4 : Infinity;
    const free = preset === "free" || camera === lens;
    controls.enableRotate = free;
    controls.touches.ONE = free ? T.TOUCH.ROTATE : T.TOUCH.PAN;
    controls.mouseButtons.LEFT = free ? T.MOUSE.ROTATE : T.MOUSE.PAN;
    controls.target.set(...framing.center);
    grid.position.set(
      Math.round(controls.target.x),
      framing.floor,
      Math.round(controls.target.z),
    );
    controls.maxZoom = 16 * distance;
    camera.far = 500 * distance;
    camera.position
      .copy(controls.target)
      .addScaledVector(
        new T.Vector3(...directions[preset]).normalize(),
        camera === lens ? lensDistance() : 55 * distance,
      );
    if (saved) {
      controls.target.fromArray(saved.target);
      camera.position.fromArray(saved.position);
    }
    camera.zoom = saved?.zoom ?? 1;
    controls.update();
    resize();
  }
  controls.addEventListener("change", draw);
  view("free", initial);
  const ro = new ResizeObserver(resize);
  ro.observe(el);
  const ghosts: T.InstancedMesh[] = [];
  const ghostMats = [0x8db8ef, 0x88e8b3].map(
    (color) =>
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.23,
        depthWrite: false,
      }),
  );
  function clear() {
    for (const g of ghosts) {
      proposal.remove(g);
      g.dispose();
    }
    ghosts.length = 0;
    for (const mesh of meshes.keys()) {
      proposal.remove(mesh);
      mesh.dispose();
    }
    meshes.clear();
  }
  const outline = new T.LineSegments(
    new T.EdgesGeometry(geometry),
    new T.LineBasicMaterial({
      color: 0x72ffb5,
      depthTest: false,
      transparent: true,
    }),
  );
  outline.scale.setScalar(1.015);
  outline.visible = false;
  outline.renderOrder = 10;
  proposal.add(outline);
  const edges = outline.geometry.getAttribute("position");
  const manyGeometry = new T.BufferGeometry();
  const manyPositions = new T.BufferAttribute(
    new Float32Array(edges.count * 3 * MAX_EDITOR_SELECTION),
    3,
  ).setUsage(T.DynamicDrawUsage);
  manyGeometry.setAttribute("position", manyPositions);
  const many = new T.LineSegments(manyGeometry, outline.material);
  many.frustumCulled = false;
  many.visible = false;
  many.renderOrder = outline.renderOrder;
  proposal.add(many);
  // A fixed two-point overlay, deliberately outside the block picking index.
  const measureGeometry = new T.BufferGeometry();
  const measurePositions = new T.Float32BufferAttribute(new Float32Array(6), 3);
  measureGeometry.setAttribute("position", measurePositions);
  const line = new T.Line(
    measureGeometry,
    new T.LineBasicMaterial({
      color: 0xffcb70,
      depthTest: false,
      depthWrite: false,
    }),
  );
  const ends = new T.Points(
    measureGeometry,
    new T.PointsMaterial({
      color: 0xffcb70,
      size: 8,
      sizeAttenuation: false,
      depthTest: false,
      depthWrite: false,
    }),
  );
  line.visible = ends.visible = false;
  line.frustumCulled = ends.frustumCulled = false;
  line.renderOrder = 11;
  ends.renderOrder = 12;
  proposal.add(line, ends);
  const surfaceDepth = new T.Group();
  world.add(surfaceDepth);
  const surface = new T.Group();
  world.add(surface);
  const terrainDepthMaterial = (side: T.Side) =>
    new T.MeshBasicMaterial({
      colorWrite: false,
      depthTest: true,
      depthWrite: true,
      side,
      forceSinglePass: true,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
  renderer.localClippingEnabled = true;
  const terrainTextures = new Map<TerrainBatch, T.CanvasTexture>();
  const terrainMaterials = new Map<
    string,
    {
      style: TerrainBatch;
      color: T.MeshLambertMaterial;
      depth: T.MeshBasicMaterial;
    }
  >();
  let source: Landscape["tiles"] | undefined;
  let palette: Landscape["materials"],
    wasSurfaceOnly: boolean,
    wereCategoriesHidden: string;
  let paletteSlots: Landscape["materialSlots"];
  let paletteAssets: Landscape["materialAssets"];
  let planAssets = new Set<string>();
  let terrainAssets = new Set<string>();
  function recordOriginalTextures() {
    el.dataset.originalPlanTextures = String(
      [...planAssets].filter((key) => textures.has(key)).length,
    );
    el.dataset.originalTerrainTextures = String(
      [...terrainAssets].filter((key) => textures.has(key)).length,
    );
  }
  function terrainSources(style: TerrainBatch) {
    const [original, fallback] = style.split("|fallback:");
    const slot = terrainTextureSlot((fallback ?? style) as TerrainBatch);
    return [
      ...(slot === grassId ? materialTextureSlots(slot) : [slot]),
      ...(fallback ? [original.split("|")[0]] : []),
    ];
  }
  const terrainGeometry = new Set<T.BufferGeometry>();
  function freeTerrain() {
    for (const geo of terrainGeometry) geo.dispose();
    terrainGeometry.clear();
    surfaceDepth.clear();
    surface.clear();
  }
  const overlays: T.InstancedMesh[] = [];
  const paints = [0xff3f46, 0x52affe, 0xff9200].map(
    (c, i) =>
      new T.MeshBasicMaterial({
        color: c,
        transparent: true,
        opacity: i === 2 ? 0.8 : 0.25,
        depthWrite: false,
        depthTest: false,
      }),
  );
  function clearZones() {
    for (const m of overlays) {
      proposal.remove(m);
      m.dispose();
    }
    overlays.length = 0;
  }
  return {
    setTextures(
      next: LocalTextures,
      localCount: number | undefined,
      serverCount: number,
    ) {
      for (const [id, mat] of mats) {
        if (
          materialTextureSlots(id).every(
            (slot) => next.get(slot) === textures.get(slot),
          )
        )
          continue;
        mat.map?.dispose();
        mat.map = blockTexture(id, next);
      }
      for (const [style, map] of terrainTextures) {
        if (
          terrainSources(style).every((id) => next.get(id) === textures.get(id))
        )
          continue;
        terrainTextures.set(style, terrainTexture(style, next));
        map.dispose();
      }
      for (const { style, color, depth } of terrainMaterials.values())
        color.map = depth.map = terrainTextures.get(style)!;
      textures = next;
      recordOriginalTextures();
      if (localCount !== undefined)
        el.dataset.localTextures = String(localCount);
      el.dataset.serverTextures = String(serverCount);
      draw();
    },
    showProposal(visible: boolean) {
      proposal.visible = visible;
      draw();
    },
    spaces(zones: Zone[], hits: Point[]) {
      clearZones();
      for (const [i, group] of [
        zones.filter((z) => z.kind === "dig"),
        zones.filter((z) => z.kind === "clear"),
        hits.map((p) => ({ min: p, max: p })),
      ].entries()) {
        if (!group.length) continue;
        const m = new T.InstancedMesh(geometry, paints[i], group.length);
        m.renderOrder = 5 + i;
        group.forEach(({ min: a, max: b }, j) =>
          m.setMatrixAt(
            j,
            new T.Matrix4()
              .makeScale(b.x - a.x + 1, b.y - a.y + 1, b.z - a.z + 1)
              .setPosition((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2),
          ),
        );
        overlays.push(m);
        proposal.add(m);
      }
      draw();
    },
    clip(axis: keyof Point, limit?: number) {
      const normal = new T.Vector3();
      normal[axis] = -1;
      renderer.clippingPlanes =
        limit === undefined ? [] : [new T.Plane(normal, limit + 0.5001)];
      draw();
    },
    terrain(land: Landscape, origin: Point) {
      const hiddenCategories = hiddenTerrainCategories(land);
      const surfaceOnly =
        land.map === "world" && hiddenCategories.includes("underground");
      if (
        source !== land.tiles ||
        palette !== land.materials ||
        paletteSlots !== land.materialSlots ||
        paletteAssets !== land.materialAssets ||
        wasSurfaceOnly !== surfaceOnly ||
        wereCategoriesHidden !== JSON.stringify(hiddenCategories)
      ) {
        freeTerrain();
        source = land.tiles;
        palette = land.materials;
        paletteSlots = land.materialSlots;
        paletteAssets = land.materialAssets;
        terrainAssets = new Set();
        wasSurfaceOnly = surfaceOnly;
        wereCategoriesHidden = JSON.stringify(hiddenCategories);
        for (const item of source) {
          for (const [style, { positions, uv }] of surfaceBatches(
            item,
            palette ?? [],
            surfaceOnly,
            hiddenCategories.filter((category) => category !== "underground"),
            paletteSlots,
            paletteAssets,
          )) {
            const geo = new T.BufferGeometry();
            terrainGeometry.add(geo);
            geo.setAttribute("position", new T.BufferAttribute(positions, 3));
            geo.setAttribute("uv", new T.BufferAttribute(uv, 2));
            geo.computeVertexNormals();
            for (const key of terrainSources(style))
              if (vanillaAssetKey(key)) terrainAssets.add(key);
            // Native BlueMap triangles already describe which side is visible.
            // Opposite faces can share a plane even across adjacent tiles.
            const sides = !item.uv
              ? [T.DoubleSide]
              : hasTerrainBackface(style)
                ? [T.FrontSide, T.BackSide]
                : [T.FrontSide];
            for (const side of sides) {
              const key = `${side}:${style}`;
              let material = terrainMaterials.get(key);
              if (!material) {
                let map = terrainTextures.get(style);
                if (!map)
                  terrainTextures.set(
                    style,
                    (map = terrainTexture(style, textures)),
                  );
                const color = terrainMaterial(map, side);
                const depth = terrainDepthMaterial(side);
                depth.map = color.map;
                depth.alphaTest = 0.08;
                // A real front face wins on a shared plane, even if its quad
                // uses the opposite diagonal. Keep both passes biased identically.
                if (side === T.BackSide)
                  depth.polygonOffsetUnits = color.polygonOffsetUnits = 9;
                terrainMaterials.set(key, (material = { style, color, depth }));
              }
              const mesh = new T.Mesh(geo, material.color);
              mesh.renderOrder = -1;
              const depthMesh = new T.Mesh(geo, material.depth);
              depthMesh.renderOrder = -2;
              depthMesh.position.set(
                tileStart(item.tile.x),
                0,
                tileStart(item.tile.z),
              );
              surfaceDepth.add(depthMesh);
              mesh.position.set(
                tileStart(item.tile.x),
                0,
                tileStart(item.tile.z),
              );
              surface.add(mesh);
            }
          }
        }
      }
      requestAssets?.(terrainAssets);
      recordOriginalTextures();
      surface.position.set(-origin.x - 0.5, -origin.y - 0.5, -origin.z - 0.5);
      surfaceDepth.position.copy(surface.position);
      const { minX, maxX, minZ, maxZ } = terrainCrop(
        land.center.x,
        land.center.z,
        origin.x,
        origin.z,
        land.radius,
      );
      const clippingPlanes = [
        new T.Plane(new T.Vector3(1, 0, 0), -minX),
        new T.Plane(new T.Vector3(-1, 0, 0), maxX),
        new T.Plane(new T.Vector3(0, 0, 1), -minZ),
        new T.Plane(new T.Vector3(0, 0, -1), maxZ),
      ];
      const opacity = terrainOpacity(land.opacity);
      // When fading, retain the opaque plan's color behind the terrain.
      // Write the nearest terrain depth after opaque geometry but before its blend pass.
      for (const { depth, color: material } of terrainMaterials.values()) {
        depth.clippingPlanes = clippingPlanes;
        if (depth.transparent !== opacity < 1) {
          depth.transparent = opacity < 1;
          depth.needsUpdate = true;
        }
        material.clippingPlanes = clippingPlanes;
        material.depthFunc = T.LessEqualDepth;
        material.depthWrite = false;
        material.opacity = opacity;
        material.alphaTest = 0.08 * Math.max(opacity, 0.001);
        if (material.transparent !== opacity < 1) {
          material.transparent = opacity < 1;
          material.needsUpdate = true;
        }
      }
      surface.visible = land.visible && opacity > 0;
      surfaceDepth.visible = surface.visible;
      el.dataset.terrain = String(surface.visible ? land.tiles.length : 0);
      el.dataset.terrainVertices = String(
        [...terrainGeometry].reduce(
          (sum, geo) => sum + geo.getAttribute("position").count,
          0,
        ),
      );
      el.dataset.terrainSourceVertices = String(
        land.tiles.reduce((sum, tile) => sum + tile.positions.length / 3, 0),
      );
      el.dataset.terrainGroups = String(
        land.tiles.reduce((sum, tile) => sum + (tile.groups?.length ?? 0), 0),
      );
      el.dataset.terrainBounds = `${minX},${maxX},${minZ},${maxZ}`;
      draw();
    },
    measure(a?: Point, b?: Point) {
      const p = a ?? b;
      ends.visible = !!p;
      line.visible = !!(a && b);
      if (p) measurePositions.setXYZ(0, p.x, p.y, p.z);
      if (a && b) measurePositions.setXYZ(1, b.x, b.y, b.z);
      measurePositions.needsUpdate = true;
      measureGeometry.setDrawRange(0, a && b ? 2 : p ? 1 : 0);
      draw();
    },
    selectMany(points: readonly Point[]) {
      const count = Math.min(points.length, MAX_EDITOR_SELECTION);
      many.visible = count > 0;
      for (let i = 0; i < count; i++) {
        const p = points[i];
        for (let v = 0; v < edges.count; v++)
          manyPositions.setXYZ(
            i * edges.count + v,
            p.x + 1.015 * edges.getX(v),
            p.y + 1.015 * edges.getY(v),
            p.z + 1.015 * edges.getZ(v),
          );
      }
      if (count) manyPositions.needsUpdate = true;
      manyGeometry.setDrawRange(0, count * edges.count);
      draw();
    },
    select(b?: Block) {
      outline.visible = !!b;
      if (b) outline.position.set(b.x, b.y, b.z);
      draw();
    },
    pick(clientX: number, clientY: number, level: number) {
      const rect = el.getBoundingClientRect(),
        ray = new T.Raycaster();
      ray.setFromCamera(
        new T.Vector2(
          ((clientX - rect.left) * 2) / rect.width - 1,
          1 - ((clientY - rect.top) * 2) / rect.height,
        ),
        camera,
      );
      if (raster) {
        // Intersect the actual layer, not just the inset drawing of a block.
        const p = ray.ray.intersectPlane(
          new T.Plane(new T.Vector3(0, 1, 0), -level),
          new T.Vector3(),
        );
        if (!p) return;
        const target = { x: Math.round(p.x), y: level, z: Math.round(p.z) };
        return { target, b: raster.get(key(target)) };
      }
      const hit = ray.intersectObjects([...meshes.keys()], false)[0];
      if (hit?.face && hit.instanceId !== undefined) {
        const b = meshes.get(hit.object as T.InstancedMesh)![hit.instanceId],
          n = hit.face.normal;
        const direction = (["x", "y", "z"] as const).reduce((a, axis) =>
          Math.abs(n[axis]) > Math.abs(n[a]) ? axis : a,
        );
        const target = { x: b.x, y: b.y, z: b.z };
        target[direction] += Math.sign(n[direction]);
        return { b, target };
      }
      if (Math.abs(ray.ray.direction.y) < 1e-8) return;
      const p = ray.ray.intersectPlane(
        new T.Plane(new T.Vector3(0, 1, 0), 0.5 - level),
        new T.Vector3(),
      );
      if (
        p &&
        Math.max(
          Math.abs(p.x - grid.position.x),
          Math.abs(p.z - grid.position.z),
        ) < 40.5
      )
        return {
          b: undefined,
          target: { x: Math.round(p.x), y: level, z: Math.round(p.z) },
        };
    },
    view,
    capture(): Bookmark {
      return {
        angle: current,
        position: camera.position.toArray(),
        target: controls.target.toArray(),
        zoom: camera.zoom,
        scale,
      };
    },
    zoom(factor: number) {
      if (camera === lens) {
        const offset = lens.position.clone().sub(controls.target);
        offset.setLength(
          T.MathUtils.clamp(
            offset.length() / factor,
            controls.minDistance,
            controls.maxDistance,
          ),
        );
        lens.position.copy(controls.target).add(offset);
        controls.update();
        draw();
        return;
      }
      camera.zoom = T.MathUtils.clamp(
        camera.zoom * factor,
        controls.minZoom,
        controls.maxZoom,
      );
      camera.updateProjectionMatrix();
      draw();
    },
    grid(on: boolean) {
      grid.visible = on;
      draw();
    },
    show(
      plan: Plan,
      blocks: Block[],
      done?: Set<string>,
      flat = false,
      preview?: { y: number; below: boolean; above: boolean },
      hide = false,
      focus = "",
      models = noModels,
      originals?: VanillaRenderSource,
    ) {
      clear();
      if (vanillaSource !== originals) {
        for (const batches of vanillaGeometries.values())
          for (const geometry of batches.values()) geometry.dispose();
        vanillaGeometries.clear();
        vanillaSource = originals;
      }
      if (models !== previousModels) {
        partialGeometries.forEach((geo) => geo.dispose());
        partialGeometries.clear();
        previousModels = models;
      }
      el.dataset.localModels = String(models.size);
      raster = flat ? new Map(blocks.map((b) => [key(b), b])) : undefined;
      if (preview) {
        const candidates = [...plan.values()];
        for (const [i, dy] of [-1, 1].entries()) {
          if (!(dy < 0 ? preview.below : preview.above)) continue;
          const neighbors = candidates.filter(
            (b) => b.y === preview.y + dy && (!hide || !done?.has(stamp(b))),
          );
          if (!neighbors.length) continue;
          const g = new T.InstancedMesh(
            geometry,
            ghostMats[i],
            neighbors.length,
          );
          neighbors.forEach((b, j) =>
            g.setMatrixAt(
              j,
              new T.Matrix4()
                .makeScale(0.93, flat ? 0.04 : 0.93, 0.93)
                .setPosition(b.x, b.y, b.z),
            ),
          );
          ghosts.push(g);
          proposal.add(g);
        }
      }
      const groups = new Map<
        string,
        {
          surfaceId: string;
          geo: T.BufferGeometry;
          items: { b: Block; m: T.Matrix4 }[];
        }
      >();
      const surfaceBlocks =
        flat || blocks.length < 1024 ? blocks : exposed(blocks, models);
      let originalModels = 0;
      for (const b of surfaceBlocks) {
        const vanilla =
          b.id.startsWith("minecraft:") && !models.has(b.id)
            ? originals?.(b, plan)
            : undefined;
        // The build layer view remains flat; use a corresponding original tile instead of the full 3D model.
        if (!flat && vanilla?.parts.length) {
          let drawn = false;
          for (const part of vanilla.parts) {
            let batches = vanillaGeometries.get(part.key);
            if (!batches) {
              batches = bakeVanillaGeometry(part.model);
              vanillaGeometries.set(part.key, batches);
            }
            for (const [surfaceId, geo] of batches) {
              const groupKey = `vanilla|${part.key}|${surfaceId}`;
              let group = groups.get(groupKey);
              if (!group)
                groups.set(groupKey, (group = { surfaceId, geo, items: [] }));
              group.items.push({
                b,
                m: new T.Matrix4().makeTranslation(b.x, b.y, b.z),
              });
              drawn = true;
            }
          }
          if (drawn) {
            originalModels++;
            continue;
          }
        }
        for (const { id, boxes } of layers(b, plan, flat)) {
          const axis = logAxis(id, b.states.axis);
          const doorSlot =
            !flat && isTexturedDoor(id)
              ? doorTextureSlot(id, b.states.half)
              : undefined;
          const legacySurface = doorSlot ?? surfaceMaterialId(id);
          const surfaceId =
            id === b.id &&
            vanilla?.particle &&
            (flat || !textures.has(legacySurface))
              ? vanilla.particle
              : legacySurface;
          const custom = flat ? undefined : models.get(id);
          const plant = !flat && !custom && isCrossedPlant(id);
          for (const [partIndex, box] of (custom ?? boxes).entries()) {
            const [w, h, d, x, y, z] = box;
            const partial =
              plant ||
              (!flat &&
                (surfaceId !== id || custom || isTexturedTrapdoor(id)) &&
                (w < 1 || h < 1 || d < 1));
            const variant = plant
              ? `plant:${(partIndex * Math.PI) / 2 + Math.PI / 4}`
              : partial
                ? box.join(",")
                : undefined;
            const groupKey = JSON.stringify([id, surfaceId, axis, variant]);
            let group = groups.get(groupKey);
            if (!group) {
              group = {
                surfaceId,
                geo:
                  id === grassId && surfaceId === legacySurface
                    ? grass
                    : boxGeometry(
                        surfaceId === legacySurface ? axis : undefined,
                        variant,
                        box,
                      ),
                items: [],
              };
              groups.set(groupKey, group);
            }
            group.items.push({
              b,
              m: new T.Matrix4()
                .makeScale(w, h, d)
                .setPosition(b.x + x, b.y + y, b.z + z),
            });
          }
        }
      }
      el.dataset.originalPlanModels = String(originalModels);
      planAssets = new Set();
      for (const { surfaceId } of groups.values())
        for (const key of materialTextureSlots(surfaceId))
          if (vanillaAssetKey(key)) planAssets.add(key);
      requestAssets?.(planAssets);
      recordOriginalTextures();
      for (const { surfaceId, geo, items } of groups.values()) {
        if (!mats.has(surfaceId))
          mats.set(surfaceId, material(surfaceId, textures));
        const mesh = new T.InstancedMesh(
          geo,
          mats.get(surfaceId),
          items.length,
        );
        items.forEach(({ m, b }, i) => {
          mesh.setMatrixAt(i, m);
          const shade =
            0.92 + 0.08 * Math.abs(Math.sin(b.x * 57 + b.z * 31 + b.y));
          mesh.setColorAt(
            i,
            focus
              ? matches(b, focus)
                ? new T.Color(1.65, 1.85, 1.1)
                : new T.Color(0.14, 0.18, 0.22)
              : done?.has(stamp(b))
                ? new T.Color(0.33, 0.9, 0.51)
                : new T.Color(shade, shade, shade),
          );
        });
        meshes.set(
          mesh,
          items.map((i) => i.b),
        );
        proposal.add(mesh);
      }
      draw();
    },
    dispose() {
      ro.disconnect();
      stopTwist();
      controls.dispose();
      clear();
      geometry.dispose();
      grass.dispose();
      logGeometries.forEach((geo) => geo.dispose());
      partialGeometries.forEach((geo) => geo.dispose());
      for (const batches of vanillaGeometries.values())
        for (const geometry of batches.values()) geometry.dispose();
      vanillaGeometries.clear();
      grid.dispose();
      ghostMats.forEach((m) => m.dispose());
      measureGeometry.dispose();
      ends.material.dispose();
      line.material.dispose();
      manyGeometry.dispose();
      outline.geometry.dispose();
      outline.material.dispose();
      for (const m of mats.values()) {
        m.map?.dispose();
        m.dispose();
      }
      freeTerrain();
      for (const map of terrainTextures.values()) map.dispose();
      for (const { color, depth } of terrainMaterials.values()) {
        color.dispose();
        depth.dispose();
      }
      clearZones();
      paints.forEach((m) => m.dispose());
      renderer.dispose();
    },
  };
}
