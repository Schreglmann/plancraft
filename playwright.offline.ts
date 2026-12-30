import { defineConfig } from "@playwright/test";
import shared from "./playwright.config";
const port = Number(process.env.PLANCRAFT_TEST_PREVIEW_PORT ?? 5183);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid preview port");
const url = `http://127.0.0.1:${port}`;
export default defineConfig({
  ...shared,
  testDir: "offline",
  use: { ...shared.use, baseURL: url },
  webServer: {
    command: `npm run preview -- --host 127.0.0.1 --port ${port} --strictPort`,
    url,
  },
});
