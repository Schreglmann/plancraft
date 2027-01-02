import { expect, test } from "@playwright/test";
import { writeFile } from "node:fs/promises";

test("exposed BlueMap dirt stays visible during an orbit without fighting the opposite tile", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await page.setContent(
    '<canvas width="720" height="500" style="width:720px;height:500px"></canvas>',
  );
  const views = await page.evaluate(async () => {
    const path = "/src/render/scene.ts";
    const { scene } = (await import(
      /* @vite-ignore */ path
    )) as typeof import("../src/render/scene");
    const canvas = document.querySelector("canvas")!;
    const drawing = scene(canvas, new Map(), false);
    const gl = canvas.getContext("webgl2")!;
    drawing.grid(false);
    const texture = (color: string) => {
      const image = document.createElement("canvas");
      image.width = image.height = 16;
      const ctx = image.getContext("2d")!;
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 16, 16);
      return image;
    };
    drawing.setTextures(
      new Map([
        ["minecraft:dirt", texture("#fc0505")],
        ["minecraft:netherrack", texture("#05fc05")],
      ]),
      0,
      0,
    );
    const tile = (
      index: number,
      x: number,
      material: number,
      otherDiagonal: boolean,
    ) => {
      const a = [x, 65, 8],
        b = [x, 75, 8],
        c = [x, 75, 20],
        d = [x, 65, 20];
      // Opposite winding and diagonal, as seen in the live PRBM tiles.
      const p =
        material === 0
          ? [a, b, c, a, c, d]
          : otherDiagonal
            ? [b, a, d, b, d, c]
            : [a, c, b, a, d, c];
      return {
        time: 0,
        tile: { map: "world", x: index, z: 0 },
        positions: Float32Array.from(p.flat()),
        uv: new Float32Array(12),
        groups: [{ material, start: 0, count: 6 }],
      };
    };
    const output = [];
    for (const mode of ["seam", "paired", "exposed"]) {
      for (const opacity of [1, 0.55]) {
        drawing.terrain(
          {
            map: "world",
            visible: true,
            center: { x: 34, y: 70, z: 16 },
            radius: 8,
            opacity,
            requested: 2,
            materials: ["dirt", "nether"],
            tiles:
              mode === "exposed"
                ? [tile(0, 32, 0, false)]
                : mode === "seam"
                  ? [tile(0, 32, 0, true), tile(1, 0, 1, true)]
                  : [
                      {
                        ...tile(0, 32, 0, false),
                        positions: Float32Array.from([
                          ...tile(0, 32, 0, false).positions,
                          ...tile(0, 32, 1, false).positions,
                        ]),
                        uv: new Float32Array(24),
                        groups: [
                          { material: 0, start: 0, count: 6 },
                          { material: 1, start: 6, count: 6 },
                        ],
                      },
                    ],
          },
          { x: 34, y: 70, z: 16 },
        );
        for (const [x, z] of [
          [22, 23],
          [12, 31],
          [5, 37],
          [-5, 37],
          [-12, 31],
          [-22, 23],
        ]) {
          drawing.view("perspective", new Map(), {
            position: [x, 5, z],
            target: [-0.5, 0, 0],
            angle: "perspective",
            zoom: 1,
            scale: 1,
          });
          const pixels = new Uint8Array(8 * 8 * 4);
          gl.readPixels(
            gl.drawingBufferWidth / 2 - 4,
            gl.drawingBufferHeight / 2 - 4,
            8,
            8,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            pixels,
          );
          let red = 0,
            green = 0;
          for (let i = 0; i < pixels.length; i += 4) {
            if (pixels[i] > 45 && pixels[i] > pixels[i + 1] + 30) red++;
            if (pixels[i + 1] > 45 && pixels[i + 1] > pixels[i] + 30) green++;
          }
          output.push({ mode, opacity, x, red, green });
        }
      }
    }
    const png = canvas.toDataURL();
    drawing.dispose();
    return { output, png };
  });
  await writeFile(
    testInfo.outputPath("BlueMap-Kante.png"),
    Buffer.from(views.png.split(",")[1], "base64"),
  );
  for (const view of views.output) {
    expect(view.red, JSON.stringify(view)).toBe(
      view.x > 0 || view.mode === "exposed" ? 64 : 0,
    );
    expect(view.green, JSON.stringify(view)).toBe(
      view.x < 0 && view.mode !== "exposed" ? 64 : 0,
    );
  }
});
