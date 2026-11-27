import { Schema, model, models, type Model, type Types } from "mongoose";

export const LOYALTY_TYPES = ["earn", "redeem", "redeem_returned", "reverse", "adjust"] as const;

/** Points history. `points` is signed: earning is positive, spending is negative. The balance lives on the User. */
export interface ILoyaltyEntry {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  type: (typeof LOYALTY_TYPES)[number];
  points: number;
  order?: Types.ObjectId;
  orderNumber?: string;
  note?: string;
  by?: string; // staff email for manual adjustments
  returnedAt?: Date; // on a "redeem" entry: the points were given back (order never paid)
  createdAt: Date;
}

const schema = new Schema<ILoyaltyEntry>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: LOYALTY_TYPES, required: true },
    points: { type: Number, required: true, validate: Number.isInteger },
    order: { type: Schema.Types.ObjectId, ref: "Order", index: true },
    orderNumber: String,
    note: { type: String, maxlength: 300 },
    by: String,
    returnedAt: Date,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
schema.index({ user: 1, createdAt: -1 });

export const LoyaltyEntry: Model<ILoyaltyEntry> = (models.LoyaltyEntry as Model<ILoyaltyEntry>) || model<ILoyaltyEntry>("LoyaltyEntry", schema);
