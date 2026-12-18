import { Schema, model, models, type Model, type Types } from "mongoose";

/**
 * A change to tell Clover about: an online sale (negative) or goods put back (positive).
 * Kept in a queue so a Clover outage never loses a sale; it is retried until it goes through.
 */
export interface IStockPush {
  ref: string; // e.g. "order:MD-1042", makes the same event impossible to queue twice
  product: Types.ObjectId;
  delta: number;
  status: "pending" | "done" | "failed";
  tries: number;
  nextAttemptAt: Date;
  claimedUntil?: Date;
  lastError?: string;
  doneAt?: Date;
  appliedFrom?: number;
  appliedTo?: number;
  createdAt: Date;
}

const schema = new Schema<IStockPush>(
  {
    ref: { type: String, required: true },
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    delta: { type: Number, required: true },
    status: { type: String, enum: ["pending", "done", "failed"], default: "pending", index: true },
    tries: { type: Number, default: 0 },
    nextAttemptAt: { type: Date, default: () => new Date() },
    claimedUntil: Date,
    lastError: String,
    doneAt: Date,
    appliedFrom: Number,
    appliedTo: Number,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
schema.index({ ref: 1, product: 1 }, { unique: true });

export const StockPush: Model<IStockPush> = (models.StockPush as Model<IStockPush>) || model<IStockPush>("StockPush", schema);
