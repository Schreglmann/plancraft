import { expect, test } from "@playwright/test";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";

// Exercise the real compiled bundle and worker across a deployment on one origin.
const integrity = (body: Buffer | string) =>
  `sha256-${createHash("sha256").update(body).digest("base64")}`;

for (const legacy of [false, true])
  test(`updates ${legacy ? "from a legacy cache-first worker" : "on online reload"} with another tab open, without losing drafts`, async ({
    page,
    context,
  }) => {
    const html = await readFile("dist/index.html", "utf8");
    const sw = await readFile("dist/sw.js", "utf8");
    const [, entries, template] =
      sw.match(/^const integrity=(.*),version="[a-f0-9]+";\n([\s\S]*)$/)!;
    const original = JSON.parse(entries);
    let build = "first";
    let blocked = false;
    const probe = (build: string) => `assets/rollout-${build}.js`;
    const variant = () =>
      html.replace(
        "<head>",
        `<head><meta name="test-rollout" content="${build}">`,
      );
    const server = createServer(async (req, res) => {
      const path = req.url === "/" ? "index.html" : req.url!.slice(1);
      res.setHeader("Cache-Control", "no-store");
      if (path === "sw.js") {
        res.setHeader("Content-Type", "text/javascript");
        const entries = {
          ...original,
          "index.html": integrity(variant()),
          [probe(build)]: integrity(build),
        };
        const id = createHash("sha256").update(build).digest("hex");
        // Reproduce the old worker's cache-first navigation and waiting lifecycle.
        const code =
          legacy && build === "first"
            ? template
                .replace("await self.skipWaiting();", "")
                .replace(
                  "const live = await fetch",
                  "const cached = await (await caches.open(name)).match(shell); if (cached) return cached; const live = await fetch",
                )
            : template;
        return res.end(
          `const integrity=${JSON.stringify(entries)},version="${id}";\n${code}`,
        );
      }
      if (path === "index.html") {
        res.setHeader("Content-Type", "text/html");
        if (blocked) {
          res.statusCode = 401;
          return res.end("Please sign in");
        }
        return res.end(variant());
      }
      if (path === probe(build)) return res.end(build);
      if (!(path in original)) {
        res.statusCode = 404;
        return res.end();
      }
      if (path.endsWith(".js"))
        res.setHeader("Content-Type", "text/javascript");
      if (path.endsWith(".css")) res.setHeader("Content-Type", "text/css");
      res.end(await readFile(`dist/${path}`));
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const addr = server.address();
    if (!addr || typeof addr === "string") throw Error("No port");
    const url = `http://127.0.0.1:${addr.port}/`;
    const current = (p: typeof page) => p.locator('meta[name="test-rollout"]');
    const button = (p: typeof page, name: string) =>
      p.getByRole("button", { name, exact: true });
    try {
      await page.goto(url);
      await expect(current(page)).toHaveAttribute("content", "first");
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
      await button(page, "Bauen").click();
      await button(page, "Layer abschließen").click();
      await expect(
        page.getByRole("status", { name: "Speicherstatus" }),
      ).toHaveText("Gespeichert");
      const second = await context.newPage();
      await second.goto(url);
      await expect(current(second)).toHaveAttribute("content", "first");
      await page.evaluate(() => {
        document.documentElement.dataset.workerChanged = "no";
        navigator.serviceWorker.addEventListener(
          "controllerchange",
          () => {
            document.documentElement.dataset.workerChanged = "yes";
          },
          { once: true },
        );
      });
      build = "second";
      await second.reload();
      if (legacy) {
        await expect(page.locator("html")).toHaveAttribute(
          "data-worker-changed",
          "yes",
        );
        await second.reload();
      }
      await expect(current(second)).toHaveAttribute("content", "second", {
        timeout: 5000,
      });
      await expect(page.locator("html")).toHaveAttribute(
        "data-worker-changed",
        "yes",
      );
      await expect(current(page)).toHaveAttribute("content", "first");
      expect(
        await page.evaluate(
          async (path) => (await fetch(path)).text(),
          probe("first"),
        ),
      ).toBe("first");
      await context.setOffline(true);
      await second.reload();
      await expect(current(second)).toHaveAttribute("content", "second");
      await button(second, "Bauen").click();
      await expect(button(second, "Layer öffnen")).toBeVisible();
      await context.setOffline(false);
      blocked = true;
      expect((await second.reload())?.status()).toBe(401);
      await expect(second.getByText("Please sign in")).toBeVisible();
      blocked = false;
      await page.close();
      await second.close();
      const fresh = await context.newPage();
      await fresh.goto(url);
      await expect(current(fresh)).toHaveAttribute("content", "second");
      const cachedProbes = await fresh.evaluate(async () => {
        const found: string[] = [];
        for (const key of await caches.keys()) {
          const cache = await caches.open(key);
          for (const request of await cache.keys()) {
            if (
              request.url.endsWith("/assets/rollout-first.js") ||
              request.url.endsWith("/assets/rollout-second.js")
            )
              found.push(request.url);
          }
        }
        return found;
      });
      expect(cachedProbes).toEqual([new URL(probe("second"), url).href]);
    } finally {
      await context.setOffline(false);
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
