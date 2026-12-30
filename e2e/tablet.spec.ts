import { expect, test } from "@playwright/test";

test.use({ hasTouch: true, viewport: { width: 1032, height: 1376 } });

test("a two-finger twist orbits the plan only in free camera views", async ({
  page,
}) => {
  await page.goto("/");
  const canvas = page.getByLabel("3D-Bauplan");
  await expect(canvas).toHaveAttribute("data-ready", "true");
  const camera = page.getByLabel("Kamerawinkel");
  const gesture = (radians: number, spread = 0) =>
    canvas.evaluate(
      (el, { radians, spread }) => {
        // Synthetic events do not register native pointers eligible for capture.
        Object.defineProperty(el, "setPointerCapture", {
          configurable: true,
          value: () => {},
        });
        const { x, y, width, height } = el.getBoundingClientRect();
        const angle = () =>
          parseFloat(el.parentElement!.style.getPropertyValue("--angle"));
        const emit = (type: string, id: number, progress: number) =>
          el.dispatchEvent(
            new PointerEvent(type, {
              bubbles: true,
              pointerId: id,
              pointerType: "touch",
              isPrimary: id === 1,
              buttons: type === "pointerup" || type === "pointercancel" ? 0 : 1,
              clientX:
                x +
                width / 2 +
                Math.cos(progress * radians) *
                  (70 + progress * spread) *
                  (id === 1 ? -1 : 1),
              clientY:
                y +
                height / 2 +
                Math.sin(progress * radians) *
                  (70 + progress * spread) *
                  (id === 1 ? -1 : 1),
            }),
          );
        const start = angle();
        for (const id of [1, 2]) emit("pointerdown", id, 0);
        for (let i = 1; i <= 16; i++)
          for (const id of [1, 2]) emit("pointermove", id, i / 16);
        emit("pointercancel", 2, 1);
        emit("pointerup", 1, 1);
        const delta = angle() - start;
        return Math.atan2(Math.sin(delta), Math.cos(delta));
      },
      { radians, spread },
    );
  expect(await gesture(Math.PI / 2)).toBeCloseTo(Math.PI / 2, 1);
  const beforePinch = await canvas.screenshot();
  expect(await gesture(0, 60)).toBeCloseTo(0, 3);
  expect((await canvas.screenshot()).equals(beforePinch)).toBe(false);
  await camera.selectOption("perspective");
  expect(await gesture(-Math.PI / 2)).toBeCloseTo(-Math.PI / 2, 1);
  await camera.selectOption("south");
  expect(await gesture(Math.PI / 2)).toBeCloseTo(0, 3);
});

test("the tablet header stays visible while only the details list scrolls", async ({
  page,
}) => {
  await page.goto("/");
  const details = page.getByRole("button", { name: "Details", exact: true });
  if ((await details.getAttribute("aria-pressed")) !== "true")
    await details.tap();
  for (const [width, height] of [
    [1032, 1376],
    [1376, 1032],
    [820, 1180],
    [820, 580],
  ]) {
    await page.setViewportSize({ width, height });
    const geometry = await page.evaluate(() => {
      const header = document.querySelector("header")!;
      const aside = document.querySelector("main > aside")!;
      const list = aside.querySelector(".list")!;
      list.scrollTop = 500;
      window.scrollTo(0, 1000);
      return {
        headerTop: header.getBoundingClientRect().top,
        asideBottom: aside.getBoundingClientRect().bottom,
        scrollY,
        scrollHeight: document.scrollingElement!.scrollHeight,
        listScroll: list.scrollTop,
      };
    });
    expect(geometry.asideBottom, `${width}x${height}`).toBeLessThanOrEqual(
      height,
    );
    expect(geometry.scrollHeight).toBe(height);
    expect(geometry.headerTop).toBe(0);
    expect(geometry.scrollY).toBe(0);
    expect(geometry.listScroll).toBeGreaterThan(0);
  }
  await page.setViewportSize({ width: 1032, height: 1376 });
  await page.screenshot({
    path: "artifacts/Plancraft-iPad.png",
    animations: "disabled",
  });
});
