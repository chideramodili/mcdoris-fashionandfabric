import { connectDb } from "../db";
import { CloverConnection } from "../../models/CloverConnection";
import { Product } from "../../models/Product";
import { StockPush } from "../../models/StockPush";
import { checkStockLevels } from "../stock-alerts";
import { getConnection } from "./auth";
import { getInventoryClient } from "./index";
import { matchItems, syncProblem, type MatchProduct } from "./match";
import { processPushes } from "./push";
import type { CloverItem, InventoryClient } from "./types";

const round3 = (n: number) => Math.round(n * 1000) / 1000;

export interface SyncSummary {
  dryRun: boolean;
  at: string;
  itemsInClover: number;
  newLinks: { productId: string; name: string; by: "code" | "name" }[];
  changes: { productId: string; name: string; from: number; to: number }[]; // website stock changed to Clover's count
  unchanged: number;
  missingInClover: number; // linked, but the item no longer exists in Clover
  notCountedInClover: number; // linked, but Clover has no stock count for it
  waitingForPush: number; // skipped: a sale is still being sent to Clover
  unmatchedProducts: number;
  unmatchedItems: number;
  ambiguous: number;
  notSynced: number;
  pushed?: { done: number; failed: number; retrying: number };
}

const toMatch = (p: { _id: unknown; name: { en: string }; code?: string; clover?: { itemId?: string }; status: string; trackStock: boolean; stockMode: string; variants?: unknown[] }): MatchProduct => ({
  id: String(p._id),
  name: p.name.en,
  code: p.code,
  cloverItemId: p.clover?.itemId ?? null,
  status: p.status,
  trackStock: p.trackStock,
  stockMode: p.stockMode,
  variantCount: p.variants?.length ?? 0,
});

/**
 * Copies Clover's stock counts onto the website (Clover is the master), after linking any products it can match safely.
 * `dryRun` only reports what would change. Only one run happens at a time.
 */
export async function runSync(opts: { dryRun?: boolean; client?: InventoryClient | null } = {}): Promise<SyncSummary> {
  const client = opts.client === undefined ? getInventoryClient() : opts.client;
  if (!client) throw new Error("Clover sync is not configured (CLOVER_INVENTORY_PROVIDER is none).");
  const dryRun = !!opts.dryRun;
  await connectDb();
  await getConnection(); // makes sure the row exists

  if (!dryRun) {
    const now = new Date();
    const lock = await CloverConnection.findOneAndUpdate({ key: "main", $or: [{ syncLockUntil: { $exists: false } }, { syncLockUntil: { $lt: now } }] }, { $set: { syncLockUntil: new Date(now.getTime() + 4 * 60_000) } });
    if (!lock) throw new Error("A sync is already running.");
  }
  try {
    const items = await client.listItems();
    const byId = new Map<string, CloverItem>(items.map((i) => [i.id, i]));
    const products = await Product.find({ status: { $ne: "archived" } }).select("name code clover status trackStock stockMode variants stock").lean();
    const m = matchItems(products.map(toMatch), items);
    const nameOf = new Map(products.map((p) => [String(p._id), p.name.en]));

    const summary: SyncSummary = {
      dryRun,
      at: new Date().toISOString(),
      itemsInClover: items.length,
      newLinks: [],
      changes: [],
      unchanged: 0,
      missingInClover: 0,
      notCountedInClover: 0,
      waitingForPush: 0,
      unmatchedProducts: m.unmatchedProducts.length,
      unmatchedItems: m.unmatchedItems.length,
      ambiguous: m.ambiguous.length,
      notSynced: m.notSynced.length,
    };

    const itemFor = new Map<string, string>(); // productId -> clover item id (existing + new links)
    for (const p of products) if (p.clover?.itemId) itemFor.set(String(p._id), p.clover.itemId);
    for (const l of m.links) {
      if (!dryRun) {
        try {
          const r = await Product.updateOne({ _id: l.productId, "clover.itemId": { $exists: false } }, { $set: { clover: { itemId: l.itemId, linkedAt: new Date(), linkedBy: l.by } } });
          if (r.modifiedCount !== 1) continue;
        } catch (err) {
          if ((err as { code?: number }).code === 11000) continue; // that Clover item got linked elsewhere meanwhile
          throw err;
        }
      }
      itemFor.set(l.productId, l.itemId);
      summary.newLinks.push({ productId: l.productId, name: nameOf.get(l.productId) ?? "", by: l.by });
    }

    const waiting = new Set((await StockPush.distinct("product", { status: "pending" })).map(String));
    const changedIds: string[] = [];
    for (const p of products) {
      const id = String(p._id);
      const itemId = itemFor.get(id);
      if (!itemId || syncProblem({ trackStock: p.trackStock, stockMode: p.stockMode, variantCount: p.variants?.length ?? 0 })) continue;
      const item = byId.get(itemId);
      if (!item) { summary.missingInClover++; continue; }
      if (item.quantity === null) { summary.notCountedInClover++; continue; }
      if (waiting.has(id)) { summary.waitingForPush++; continue; }
      const to = Math.max(0, round3(item.quantity));
      if (to === p.stock) { summary.unchanged++; continue; }
      if (!dryRun) {
        // Only change it if nobody changed it since we read it (a sale landing right now wins and is sorted out next run).
        const r = await Product.updateOne({ _id: p._id, stock: p.stock }, { $set: { stock: to } });
        if (r.modifiedCount !== 1) continue;
        changedIds.push(id);
      }
      summary.changes.push({ productId: id, name: p.name.en, from: p.stock, to });
    }
    if (changedIds.length) await checkStockLevels(changedIds).catch((e) => console.error("Stock check failed after Clover sync:", e));
    if (!dryRun) summary.pushed = await processPushes(client);

    if (!dryRun) {
      await CloverConnection.updateOne({ key: "main" }, { $set: { lastSyncAt: new Date(), lastSummary: { ...summary, changes: summary.changes.slice(0, 50), newLinks: summary.newLinks.slice(0, 50) } }, $unset: { lastError: "", syncLockUntil: "" } });
    }
    return summary;
  } catch (err) {
    if (!dryRun) await CloverConnection.updateOne({ key: "main" }, { $set: { lastError: String((err as Error).message).slice(0, 300) }, $unset: { syncLockUntil: "" } });
    throw err;
  }
}

