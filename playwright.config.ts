import { defineConfig } from "@playwright/test";
const webkit = process.env.PLANCRAFT_WEBKIT === "1";
export default defineConfig({
  testDir: "e2e",
  workers: 1,
  timeout: 30000,
  use: {
    baseURL: "http://127.0.0.1:5182",
    browserName: webkit ? "webkit" : "chromium",
    launchOptions: webkit
      ? { executablePath: process.env.PLANCRAFT_WEBKIT_BIN || undefined }
      : { args: ["--enable-unsafe-swiftshader"] },
  },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 5182 --strictPort",
    url: "http://127.0.0.1:5182",
  },
});
