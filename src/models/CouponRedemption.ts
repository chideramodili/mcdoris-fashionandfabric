import { Schema, model, models, type Model, type Types } from "mongoose";

/** One row per order that uses a coupon. "released" means the order was never paid and the use was given back. */
export interface ICouponRedemption {
  coupon: Types.ObjectId;
  order: Types.ObjectId;
  email: string;
  state: "active" | "released";
  createdAt: Date;
}

const schema = new Schema<ICouponRedemption>(
  {
    coupon: { type: Schema.Types.ObjectId, ref: "Coupon", required: true },
    order: { type: Schema.Types.ObjectId, ref: "Order", required: true, unique: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    state: { type: String, enum: ["active", "released"], default: "active" },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
schema.index({ coupon: 1, email: 1, state: 1 });

export const CouponRedemption: Model<ICouponRedemption> =
  (models.CouponRedemption as Model<ICouponRedemption>) || model<ICouponRedemption>("CouponRedemption", schema);
