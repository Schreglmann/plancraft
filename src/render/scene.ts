import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { Block, Plan } from "../core/plan";
import { material, parts } from "./models";
export function scene(el: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas: el,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const world = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 500);
  const controls = new OrbitControls(camera, el);
  controls.maxPolarAngle = Math.PI * 0.4999;
  controls.minZoom = 0.28;
  controls.maxZoom = 16;
  const sun = new T.DirectionalLight(0xffefd7, 2.1);
  sun.position.set(-6, 11, 7);
  const grid = new T.GridHelper(81, 81, 0x617381, 0x526372);
  grid.position.y = -0.51;
  grid.material.transparent = true;
  grid.material.opacity = 0.29;
  world.add(grid, sun, new T.HemisphereLight(0xf6faff, 0xb6b8cf, 1.98));
  const geometry = new T.BoxGeometry(),
    mats = new Map<string, T.MeshLambertMaterial>();
  const meshes = new Map<T.InstancedMesh, Block[]>();
  const draw = () => {
    renderer.render(world, camera);
    el.dataset.ready = "true";
    el.style.setProperty("--angle", controls.getAzimuthalAngle() + "rad");
  };
  const resize = () => {
    const w = el.clientWidth,
      h = el.clientHeight;
    if (!w || !h) return;
    const half = Math.max(14, (15.8 * h) / w);
    camera.left = (-half * w) / h;
    camera.right = -camera.left;
    camera.top = half;
    camera.bottom = -half;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    draw();
  };
  function view(top = false) {
    controls.target.set(0, 3.55, 1);
    camera.position
      .copy(controls.target)
      .add(top ? new T.Vector3(0, 50, 0.001) : new T.Vector3(25, 24, 42));
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    controls.update();
    draw();
  }
  controls.addEventListener("change", draw);
  view();
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(el);
  function clear() {
    for (const mesh of meshes.keys()) {
      world.remove(mesh);
      mesh.dispose();
    }
    meshes.clear();
  }
  return {
    view,
    zoom(factor: number) {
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
    show(plan: Plan, blocks: Block[]) {
      clear();
      const groups = new Map<string, { b: Block; m: T.Matrix4 }[]>();
      for (const b of blocks) {
        if (!groups.has(b.id)) groups.set(b.id, []);
        for (const [w, h, d, x, y, z] of parts(b, plan))
          groups
            .get(b.id)!
            .push({
              b,
              m: new T.Matrix4()
                .makeScale(w, h, d)
                .setPosition(b.x + x, b.y + y, b.z + z),
            });
      }
      for (const [id, items] of groups) {
        if (!mats.has(id)) mats.set(id, material(id));
        const mesh = new T.InstancedMesh(geometry, mats.get(id), items.length);
        items.forEach(({ m, b }, i) => {
          mesh.setMatrixAt(i, m);
          const shade =
            0.92 + 0.08 * Math.abs(Math.sin(b.x * 57 + b.z * 31 + b.y));
          mesh.setColorAt(i, new T.Color(shade, shade, shade));
        });
        meshes.set(
          mesh,
          items.map((i) => i.b),
        );
        world.add(mesh);
      }
      draw();
    },
    dispose() {
      ro.disconnect();
      controls.dispose();
      clear();
      geometry.dispose();
      grid.dispose();
      for (const m of mats.values()) {
        m.map?.dispose();
        m.dispose();
      }
      renderer.dispose();
    },
  };
}
