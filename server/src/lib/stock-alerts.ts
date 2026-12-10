import type { Types } from "mongoose";
import { connectDb } from "./db";
import { Product, type IProduct } from "../models/Product";
import { notifyStockAlert } from "./notifications";

export type StockLevel = "ok" | "low" | "out";
const RANK: Record<StockLevel, number> = { ok: 0, low: 1, out: 2 };

type Fields = Pick<IProduct, "trackStock" | "stockMode" | "stock" | "reservedStock" | "lowStockThreshold"> & { variants?: { stock: number }[] };

/** How much is left, in plain terms. Products with sizes or colours only raise "out" (every one sold out), not "low". */
export function stockLevelOf(p: Fields): StockLevel {
  if (!p.trackStock || p.stockMode !== "ready_stock") return "ok";
  if (p.variants && p.variants.length > 0) return p.variants.every((v) => v.stock <= 0) ? "out" : "ok";
  const left = p.stock - p.reservedStock;
  if (left <= 0) return "out";
  return left <= p.lowStockThreshold ? "low" : "ok";
}

/**
 * Re-checks products after stock changed. The level is stored on the product, so the shop is told once when an
 * item gets worse (ok -> low -> out) and not again on every sale. Getting better just resets the level quietly.
 * `notify: false` is for staff edits (she already knows).
 */
export async function checkStockLevels(ids: (Types.ObjectId | string)[], opts: { notify?: boolean } = {}): Promise<void> {
  const notify = opts.notify ?? true;
  await connectDb();
  const unique = [...new Set(ids.map(String))];
  const products = await Product.find({ _id: { $in: unique } }).lean();
  for (const p of products) {
    const now = stockLevelOf(p);
    const before = (p.stockAlertLevel ?? "ok") as StockLevel;
    if (now === before) continue;
    // The match on the old level means two sales at the same moment cannot both send the alert.
    const r = await Product.updateOne({ _id: p._id, stockAlertLevel: before }, { $set: { stockAlertLevel: now } });
    if (r.modifiedCount === 1 && notify && RANK[now] > RANK[before]) {
      await notifyStockAlert({ id: String(p._id), name: p.name.en, code: p.code, level: now as "low" | "out", left: Math.max(0, p.stock - p.reservedStock), unit: p.unitLabel?.en || p.soldBy }).catch((e) => console.error("Stock alert failed:", e));
    }
  }
}
