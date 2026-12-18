import { getAccess } from "./auth";
import type { CloverItem, InventoryClient } from "./types";

type RawItem = { id: string; name?: string; code?: string; sku?: string; deleted?: boolean; itemStock?: { quantity?: number; stockCount?: number } };

async function cloverFetch(path: string, init: { method?: string; body?: unknown } = {}): Promise<Response> {
  const a = await getAccess();
  return fetch(`${a.api}/v3/merchants/${a.merchantId}${path}`, {
    method: init.method ?? "GET",
    headers: { authorization: `Bearer ${a.token}`, accept: "application/json", "content-type": "application/json", "user-agent": "McDorisSite / 1.0 (inventory sync)" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(20000),
  });
}

async function fail(what: string, res: Response): Promise<never> {
  console.error(`Clover ${what} failed:`, res.status, (await res.text()).slice(0, 300));
  throw new Error(`Clover ${what} failed (${res.status})`);
}

const qty = (s?: RawItem["itemStock"]) => (typeof s?.quantity === "number" ? s.quantity : typeof s?.stockCount === "number" ? s.stockCount : null);

export const cloverClient: InventoryClient = {
  async listItems() {
    const out: CloverItem[] = [];
    for (let offset = 0; ; offset += 500) {
      const res = await cloverFetch(`/items?expand=itemStock&limit=500&offset=${offset}`);
      if (!res.ok) await fail("item list", res);
      const page = ((await res.json()) as { elements?: RawItem[] }).elements ?? [];
      for (const i of page) {
        if (i.deleted) continue;
        out.push({ id: i.id, name: i.name ?? "", code: i.code?.trim() || null, sku: i.sku?.trim() || null, quantity: qty(i.itemStock) });
      }
      if (page.length < 500) break;
      if (offset > 20000) throw new Error("Clover item list is unexpectedly long");
    }
    return out;
  },
  async getQuantity(itemId) {
    const res = await cloverFetch(`/item_stocks/${encodeURIComponent(itemId)}`);
    if (res.status === 404) return null; // Clover is not counting this item
    if (!res.ok) await fail("stock read", res);
    return qty((await res.json()) as RawItem["itemStock"]);
  },
  async setQuantity(itemId, quantity) {
    const path = `/item_stocks/${encodeURIComponent(itemId)}`;
    // Clover's guide shows POST and its reference shows PUT; both are accepted by older docs, so fall back if one is refused.
    let res = await cloverFetch(path, { method: "POST", body: { quantity } });
    if (res.status === 404 || res.status === 405) res = await cloverFetch(path, { method: "PUT", body: { quantity } });
    if (!res.ok) await fail("stock update", res);
  },
};
