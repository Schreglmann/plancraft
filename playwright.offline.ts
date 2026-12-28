import { defineConfig } from "@playwright/test";
import shared from "./playwright.config";
const url = "http://127.0.0.1:5183";
export default defineConfig({
  ...shared,
  testDir: "offline",
  use: { ...shared.use, baseURL: url },
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 5183 --strictPort",
    url,
  },
});
