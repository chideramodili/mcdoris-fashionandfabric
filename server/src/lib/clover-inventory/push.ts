import type { Types } from "mongoose";
import { connectDb } from "../db";
import { Product } from "../../models/Product";
import { StockPush } from "../../models/StockPush";
import { getInventoryClient, syncIsOn } from "./index";
import { syncProblem } from "./match";
import type { InventoryClient } from "./types";

const round3 = (n: number) => Math.round(n * 1000) / 1000;
export const MAX_TRIES = 10;

/** What Clover's count becomes after a change. Never below zero. */
export function applyDelta(current: number, delta: number): number {
  return Math.max(0, round3(current + delta));
}

/** Waits longer after each failed try: 1, 2, 4... minutes, up to an hour. */
export function backoffMinutes(tries: number): number {
  return Math.min(60, 2 ** Math.max(0, tries - 1));
}

type Change = { product: Types.ObjectId | string; delta: number };

/**
 * Queues "tell Clover" for products that are linked to a Clover item. `ref` names the event (an order number, a return),
 * so asking twice for the same event does nothing the second time. Products without a Clover item are ignored.
 */
export async function enqueuePushes(changes: Change[], ref: string): Promise<number> {
  if (!changes.length || !(await syncIsOn())) return 0;
  await connectDb();
  const sums = new Map<string, number>();
  for (const c of changes) sums.set(String(c.product), round3((sums.get(String(c.product)) ?? 0) + c.delta));
  const products = await Product.find({ _id: { $in: [...sums.keys()] }, "clover.itemId": { $type: "string" } })
    .select("trackStock stockMode variants")
    .lean();
  let queued = 0;
  for (const p of products) {
    if (syncProblem({ trackStock: p.trackStock, stockMode: p.stockMode, variantCount: p.variants?.length ?? 0 })) continue;
    const delta = sums.get(String(p._id)) ?? 0;
    if (!delta) continue;
    const r = await StockPush.updateOne({ ref, product: p._id }, { $setOnInsert: { delta, status: "pending", tries: 0, nextAttemptAt: new Date() } }, { upsert: true });
    if (r.upsertedCount) queued++;
  }
  return queued;
}

export type PushResult = { done: number; failed: number; retrying: number };

/** Sends queued changes to Clover, oldest first. Safe to run from several places at once: each change is claimed first. */
export async function processPushes(client: InventoryClient | null = getInventoryClient(), limit = 50): Promise<PushResult> {
  const result: PushResult = { done: 0, failed: 0, retrying: 0 };
  if (!client) return result;
  await connectDb();
  const due = await StockPush.find({ status: "pending", nextAttemptAt: { $lte: new Date() } }).sort({ createdAt: 1 }).limit(limit).lean();
  for (const job of due) {
    const now = new Date();
    const claimed = await StockPush.findOneAndUpdate(
      { _id: job._id, status: "pending", $or: [{ claimedUntil: { $exists: false } }, { claimedUntil: { $lt: now } }] },
      { $set: { claimedUntil: new Date(now.getTime() + 60_000) } },
      { new: true },
    ).lean();
    if (!claimed) continue;
    try {
      const p = await Product.findById(job.product).select("clover").lean();
      if (!p?.clover?.itemId) {
        await StockPush.updateOne({ _id: job._id }, { $set: { status: "done", doneAt: new Date(), lastError: "Product is no longer linked to Clover" } });
        result.done++;
        continue;
      }
      const current = await client.getQuantity(p.clover.itemId);
      if (current === null) {
        await StockPush.updateOne({ _id: job._id }, { $set: { status: "done", doneAt: new Date(), lastError: "Clover is not counting stock for this item" } });
        result.done++;
        continue;
      }
      const next = applyDelta(current, job.delta);
      await client.setQuantity(p.clover.itemId, next);
      await StockPush.updateOne({ _id: job._id }, { $set: { status: "done", doneAt: new Date(), appliedFrom: current, appliedTo: next }, $unset: { lastError: "", claimedUntil: "" } });
      result.done++;
    } catch (err) {
      const tries = job.tries + 1;
      const final = tries >= MAX_TRIES;
      await StockPush.updateOne(
        { _id: job._id },
        { $set: { tries, lastError: String((err as Error).message).slice(0, 300), status: final ? "failed" : "pending", nextAttemptAt: new Date(Date.now() + backoffMinutes(tries) * 60_000) }, $unset: { claimedUntil: "" } },
      );
      if (final) result.failed++;
      else result.retrying++;
    }
  }
  return result;
}

/** Sends right away, without ever breaking the caller (a Clover outage must not fail an order). */
export async function flushPushes(): Promise<void> {
  try {
    await processPushes();
  } catch (err) {
    console.error("Could not send stock changes to Clover:", err);
  }
}
