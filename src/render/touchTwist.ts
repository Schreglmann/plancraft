// OrbitControls owns panning and pinching. Add only the change in angle
// between the two contacts, not the movement of their shared center.
export function touchTwist(
  canvas: HTMLCanvasElement,
  rotate: (angle: number) => void,
) {
  const listeners = new AbortController();
  const { signal } = listeners;
  const contacts = new Map<number, PointerEvent>();
  const document = canvas.ownerDocument;
  canvas.addEventListener(
    "pointerdown",
    (event) => {
      if (event.pointerType === "touch") contacts.set(event.pointerId, event);
    },
    { signal },
  );
  document.addEventListener(
    "pointermove",
    (event) => {
      const previous = contacts.get(event.pointerId);
      if (!previous) return;
      contacts.set(event.pointerId, event);
      if (contacts.size !== 2) return;
      const second = [...contacts.values()].find(
        (point) => point.pointerId !== event.pointerId,
      )!;
      const ax = previous.clientX - second.clientX;
      const ay = previous.clientY - second.clientY;
      const bx = event.clientX - second.clientX;
      const by = event.clientY - second.clientY;
      // An angle measured with nearly coincident contacts is unstable.
      if (Math.hypot(ax, ay) < 16 || Math.hypot(bx, by) < 16) return;
      const delta = Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
      if (delta) rotate(delta);
    },
    { signal },
  );
  const end = (event: PointerEvent) => contacts.delete(event.pointerId);
  document.addEventListener("pointerup", end, { signal });
  document.addEventListener("pointercancel", end, { signal });
  document.defaultView?.addEventListener("blur", () => contacts.clear(), {
    signal,
  });
  return () => listeners.abort();
}
