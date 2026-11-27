import type { Types } from "mongoose";
import { Product } from "../models/Product";

export type Hold = { product: Types.ObjectId | string; variantId?: Types.ObjectId | string | null; quantity: number };

export class StockError extends Error {
  constructor(public holdIndex: number) {
    super("Not enough stock");
  }
}

async function reserveOne(h: Hold): Promise<boolean> {
  if (h.variantId) {
    // Variant stock is reduced right away; it is given back if the order is not paid.
    const r = await Product.updateOne(
      { _id: h.product, variants: { $elemMatch: { _id: h.variantId, stock: { $gte: h.quantity } } } },
      { $inc: { "variants.$.stock": -h.quantity } },
    );
    return r.modifiedCount === 1;
  }
  // Product-level stock is "held" in reservedStock so that stock - reservedStock is what can still be sold.
  const r = await Product.updateOne(
    { _id: h.product, $expr: { $gte: [{ $subtract: ["$stock", "$reservedStock"] }, h.quantity] } },
    { $inc: { reservedStock: h.quantity } },
  );
  return r.modifiedCount === 1;
}

async function releaseOne(h: Hold): Promise<void> {
  if (h.variantId) {
    await Product.updateOne({ _id: h.product, "variants._id": h.variantId }, { $inc: { "variants.$.stock": h.quantity } });
  } else {
    await Product.updateOne({ _id: h.product }, { $inc: { reservedStock: -h.quantity } });
  }
}

/** All-or-nothing: if any line cannot be reserved, the ones already reserved are given back and StockError is thrown. */
export async function reserveStock(holds: Hold[]): Promise<void> {
  const done: Hold[] = [];
  for (let i = 0; i < holds.length; i++) {
    if (!(await reserveOne(holds[i]!))) {
      await Promise.all(done.map(releaseOne));
      throw new StockError(i);
    }
    done.push(holds[i]!);
  }
}

export async function releaseStock(holds: Hold[]): Promise<void> {
  await Promise.all(holds.map(releaseOne));
}

/** Payment confirmed: a held unit becomes a sold unit. (Variants were already reduced when reserved.) */
export async function commitStock(holds: Hold[]): Promise<void> {
  await Promise.all(
    holds
      .filter((h) => !h.variantId)
      .map((h) => Product.updateOne({ _id: h.product }, { $inc: { stock: -h.quantity, reservedStock: -h.quantity } })),
  );
}

/** Goods came back (full refund with "restock"): put the units back on the shelf. */
export async function restockStock(holds: Hold[]): Promise<void> {
  await Promise.all(
    holds.map((h) =>
      h.variantId
        ? Product.updateOne({ _id: h.product, "variants._id": h.variantId }, { $inc: { "variants.$.stock": h.quantity } })
        : Product.updateOne({ _id: h.product }, { $inc: { stock: h.quantity } }),
    ),
  );
}
