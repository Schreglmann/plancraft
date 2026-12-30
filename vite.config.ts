import { defineConfig } from "vite";
import { terrain } from "./src/world/proxy.ts";
import react from "@vitejs/plugin-react";
import pkg from "./package.json" with { type: "json" };

const revision = process.env.PLANCRAFT_BUILD_REVISION ?? "";
if (revision && !/^[a-f0-9]{40}$/.test(revision))
  throw new Error(
    "PLANCRAFT_BUILD_REVISION muss ein vollständiger Git-SHA sein",
  );

export default defineConfig({
  define: {
    "import.meta.env.VITE_PLANCRAFT_VERSION": JSON.stringify(pkg.version),
    "import.meta.env.VITE_PLANCRAFT_REVISION": JSON.stringify(revision),
  },
  plugins: [
    react(),
    {
      name: "plancraft-build-info",
      transformIndexHtml() {
        return [
          {
            tag: "meta",
            attrs: { name: "plancraft-revision", content: revision },
          },
        ];
      },
    },
    {
      name: "terrain",
      configureServer(server) {
        server.middlewares.use("/api/terrain", terrain);
      },
      configurePreviewServer(server) {
        server.middlewares.use("/api/terrain", terrain);
      },
    },
  ],
  base: "./",
  ssr: { noExternal: ["@zip.js/zip.js", "idb-keyval"] },
  build: { target: "es2022", license: true },
});
