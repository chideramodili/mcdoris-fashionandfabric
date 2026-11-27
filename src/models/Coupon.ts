import { Schema, model, models, type Model, type Types } from "mongoose";

export const COUPON_TYPES = ["percent", "fixed", "free_shipping"] as const;

export interface ICoupon {
  _id: Types.ObjectId;
  code: string; // always upper case
  description?: string;
  type: (typeof COUPON_TYPES)[number];
  percentOff?: number; // whole percent, for type "percent"
  amountOffCents?: number; // for type "fixed"
  maxDiscountCents?: number; // cap for percent coupons
  minSubtotalCents: number;
  startsAt?: Date;
  endsAt?: Date;
  maxUses?: number; // across all customers
  usedCount: number;
  perCustomerLimit?: number; // per email address
  active: boolean;
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const schema = new Schema<ICoupon>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 30 },
    description: { type: String, maxlength: 200 },
    type: { type: String, enum: COUPON_TYPES, required: true },
    percentOff: { type: Number, min: 1, max: 100 },
    amountOffCents: { type: Number, min: 1 },
    maxDiscountCents: { type: Number, min: 1 },
    minSubtotalCents: { type: Number, default: 0, min: 0 },
    startsAt: Date,
    endsAt: Date,
    maxUses: { type: Number, min: 1 },
    usedCount: { type: Number, default: 0, min: 0 },
    perCustomerLimit: { type: Number, min: 1 },
    active: { type: Boolean, default: true },
    createdBy: String,
  },
  { timestamps: true },
);

export const Coupon: Model<ICoupon> = (models.Coupon as Model<ICoupon>) || model<ICoupon>("Coupon", schema);
