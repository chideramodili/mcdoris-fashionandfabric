import { getEnv } from "../env";
import type { CloverItem, InventoryClient } from "./types";

/** A pretend Clover for local testing. Lives in memory, so it resets when the server restarts. */
const items = new Map<string, CloverItem>();
let seeded = false;
function seed() {
  if (seeded) return;
  seeded = true;
  try {
    const raw = getEnv().CLOVER_MOCK_ITEMS;
    for (const i of raw ? (JSON.parse(raw) as Partial<CloverItem>[]) : []) {
      if (i.id) items.set(i.id, { id: i.id, name: i.name ?? "", code: i.code ?? null, sku: i.sku ?? null, quantity: i.quantity ?? null });
    }
  } catch {
    console.error("CLOVER_MOCK_ITEMS is not valid JSON");
  }
}
export const mockStore = {
  set: (i: CloverItem) => void items.set(i.id, i),
  clear: () => items.clear(),
  all: () => [...items.values()],
};

export const mockClient: InventoryClient = {
  async listItems() {
    seed();
    return mockStore.all().map((i) => ({ ...i }));
  },
  async getQuantity(id) {
    seed();
    return items.get(id)?.quantity ?? null;
  },
  async setQuantity(id, quantity) {
    seed();
    const i = items.get(id);
    if (i) items.set(id, { ...i, quantity });
  },
};
