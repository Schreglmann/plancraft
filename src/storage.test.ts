import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import { create, load } from "./storage";
import { createStore, set } from "idb-keyval";
it("never boots into a broken project after a failed switch", async () => {
  const good = await create("Good");
  await set(
    "broken",
    { revision: 1, plan: [] },
    createStore("plancraft-v1", "drafts"),
  );
  await expect(load("broken")).rejects.toThrow();
  expect((await load()).id).toBe(good.id);
});
