import { type Plan } from "./plan";
import { color } from "./registry";
// Schematic previews: occupied cells, not textured Minecraft geometry.
export function preview(plan: Plan, view = "iso") {
  if (!["top", "front", "side", "iso"].includes(view))
    throw Error("view: top | front | side | iso");
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  const cells = [...plan.values()]
    .map(({ x, y, z, id }) => {
      const [u, v, depth] =
        view === "top"
          ? [x, z, y]
          : view === "front"
            ? [x, -y, z]
            : view === "side"
              ? [-z, -y, x]
              : [x - z, (x + z) / 2 - y, x + y + z];
      left = Math.min(left, u);
      right = Math.max(right, u);
      top = Math.min(top, v);
      bottom = Math.max(bottom, v);
      return { u, v, depth, fill: color(id) };
    })
    .sort((a, b) => a.depth - b.depth || a.u - b.u || a.v - b.v);
  if (!cells.length) left = right = top = bottom = 0;
  const draw = cells
    .map(({ u, v, fill }) => {
      const pos = `translate(${u - left} ${v - top})`;
      if (view !== "iso")
        return `<rect transform="${pos}" width="1" height="1" fill="${fill}"/>`;
      return `<g transform="${pos}"><path d="M0 0l1 .5v1l-1 .5-1-.5v-1z" fill="${fill}"/><path d="M0 1l1-.5v1l-1 .5z" fill="#000" opacity=".32"/><path d="M0 1l-1-.5v1l1 .5z" fill="#000" opacity=".14"/></g>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="768" viewBox="-2 -1 ${right - left + 4} ${bottom - top + 4}" stroke="#111822" stroke-width=".02">${draw}</svg>`;
}
