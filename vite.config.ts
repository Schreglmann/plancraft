import { defineConfig } from "vite";
import { terrain } from "./src/world/proxy.ts";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [
    react(),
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
