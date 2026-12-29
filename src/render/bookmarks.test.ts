import { expect, it } from "vitest";
import { readBookmarks } from "./bookmarks";
it("keeps valid camera slots at their indices and ignores malformed local data", () => {
  const good = {
    angle: "free",
    position: [-10, 32, 14],
    target: [1, 2, 3],
    zoom: 3,
    scale: 1,
  };
  expect(readBookmarks([null, good, null, good])).toEqual([null, good, null]);
  for (const change of [
    { angle: "constructor" },
    { zoom: 0 },
    { scale: Infinity },
    { position: good.target },
    { target: [1, 2, NaN] },
    { position: [1, 2] },
    { angle: "perspective", zoom: 100 },
  ])
    expect(readBookmarks([{ ...good, ...change }])[0]).toBeNull();
  expect(readBookmarks("old")).toEqual([null, null, null]);
});
