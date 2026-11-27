import { z } from "zod";
import { Types } from "mongoose";
import { noHtml } from "./content";
import { connectDb } from "./db";
import { Product } from "../models/Product";
import { Review } from "../models/Review";

const safe = (max: number) => z.string().trim().max(max).refine(noHtml, "HTML is not allowed");

export const reviewCreate = z.object({ rating: z.number().int().min(1).max(5), title: safe(100).optional(), body: safe(2000).min(10, "Please write at least a few words") }).strict();
export const reviewModerate = z
  .object({ status: z.enum(["approved", "rejected", "pending"]), shopReply: safe(1000).nullable().optional() })
  .strict();

/** "Ana Okafor" -> "Ana O." so customers never appear with their full name. */
export function displayName(full: string): string {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Customer";
  const first = parts[0]!.slice(0, 30);
  return parts.length > 1 ? `${first} ${parts[parts.length - 1]![0]!.toUpperCase()}.` : first;
}

export type Summary = { average: number; count: number; distribution: Record<1 | 2 | 3 | 4 | 5, number> };

export function summarise(rows: { _id: number; n: number }[]): Summary {
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as Summary["distribution"];
  let count = 0;
  let sum = 0;
  for (const r of rows) {
    if (r._id >= 1 && r._id <= 5) {
      distribution[r._id as 1 | 2 | 3 | 4 | 5] = r.n;
      count += r.n;
      sum += r._id * r.n;
    }
  }
  return { average: count ? Math.round((sum / count) * 10) / 10 : 0, count, distribution };
}

export async function productSummary(productId: Types.ObjectId | string): Promise<Summary> {
  await connectDb();
  const rows = await Review.aggregate<{ _id: number; n: number }>([{ $match: { product: new Types.ObjectId(String(productId)), status: "approved" } }, { $group: { _id: "$rating", n: { $sum: 1 } } }]);
  return summarise(rows);
}

/** Refreshes the star rating shown on the product. Call after any change to which reviews are approved. */
export async function refreshProductRating(productId: Types.ObjectId | string): Promise<void> {
  const s = await productSummary(productId);
  await Product.updateOne({ _id: productId }, { $set: { ratingAverage: s.average, ratingCount: s.count } });
}
