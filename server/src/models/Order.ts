import { Schema, model, models, type Model, type Types } from "mongoose";

export const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded", "partially_refunded"] as const;
export const ORDER_STATUSES = ["pending_payment", "confirmed", "processing", "completed", "cancelled"] as const;
export const FULFILMENT_STATUSES = ["unfulfilled", "packed", "shipped", "delivered", "ready_for_pickup"] as const;

export interface IOrderItem {
  _id: Types.ObjectId;
  product: Types.ObjectId;
  variantId?: Types.ObjectId;
  // Snapshot at purchase time. Later edits to the product never change a past order.
  name: string;
  variantLabel?: string;
  image?: string;
  soldBy: string;
  unitLabel?: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  weightOunces?: number;
}

export interface IAddress {
  name: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface IOrder {
  _id: Types.ObjectId;
  number: string; // e.g. MD-100245
  user?: Types.ObjectId;
  contact: { email: string; phone?: string };
  shippingAddress?: IAddress; // absent for store pickup
  items: Types.DocumentArray<IOrderItem>;
  shippingMethod: { id: string; label: string; type: "shipping" | "pickup"; estimatedDays?: string };
  notes?: string;
  language: "en" | "es";
  refundedCents: number;
  refunds: { at: Date; amountCents: number; note: string; by: string; restocked: boolean }[];
  internalNotes: { at: Date; by: string; text: string }[];
  marketingOptIn: boolean;
  notify?: { sms: boolean; whatsapp: boolean }; // text updates the customer agreed to
  createAccountRequested: boolean;
  acceptedTermsAt: Date;
  currency: "USD";
  totals: { subtotalCents: number; discountCents: number; loyaltyDiscountCents: number; shippingCents: number; taxCents: number; taxLabel: string; taxBasisPoints: number; totalCents: number };
  coupon?: { code: string; type: "percent" | "fixed" | "free_shipping"; discountCents: number; freeShipping: boolean };
  loyalty?: { pointsRedeemed: number; pointsToEarn: number; earnedAt?: Date; pointsReversed: number };
  paymentStatus: (typeof PAYMENT_STATUSES)[number];
  orderStatus: (typeof ORDER_STATUSES)[number];
  fulfilmentStatus: (typeof FULFILMENT_STATUSES)[number];
  payment: { provider?: string; sessionId?: string; paymentId?: string; paidAt?: Date; amountCents?: number };
  tracking?: { carrier?: string; number?: string; url?: string };
  reservation: { state: "held" | "committed" | "released"; expiresAt: Date; holds: { product: Types.ObjectId; variantId?: Types.ObjectId; quantity: number }[] };
  restocked: { product: Types.ObjectId; variantId?: Types.ObjectId; quantity: number }[]; // goods taken back into stock so far
  restockVersion: number;
  cart?: Types.ObjectId;
  statusTokenHash: string;
  flags: string[]; // e.g. "stock_conflict": needs a person to look at it
  history: { at: Date; text: string }[];
  createdAt: Date;
  updatedAt: Date;
}

const address = new Schema<IAddress>(
  { name: String, line1: String, line2: String, city: String, state: String, postalCode: String, country: String },
  { _id: false },
);

const itemSchema = new Schema<IOrderItem>({
  product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
  variantId: Schema.Types.ObjectId,
  name: { type: String, required: true },
  variantLabel: String,
  image: String,
  soldBy: String,
  unitLabel: String,
  quantity: { type: Number, required: true, min: 0.01 },
  unitPriceCents: { type: Number, required: true, min: 0 },
  lineTotalCents: { type: Number, required: true, min: 0 },
  weightOunces: Number,
});

const schema = new Schema<IOrder>(
  {
    number: { type: String, required: true, unique: true },
    user: { type: Schema.Types.ObjectId, ref: "User", index: true },
    contact: { email: { type: String, required: true, lowercase: true, trim: true, index: true }, phone: String },
    shippingAddress: address,
    items: [itemSchema],
    shippingMethod: { id: String, label: String, type: { type: String, enum: ["shipping", "pickup"] }, estimatedDays: String },
    notes: { type: String, maxlength: 500 },
    language: { type: String, enum: ["en", "es"], default: "en" },
    refundedCents: { type: Number, default: 0, min: 0 },
    refunds: [{ _id: false, at: Date, amountCents: Number, note: String, by: String, restocked: Boolean }],
    internalNotes: [{ _id: false, at: Date, by: String, text: { type: String, maxlength: 1000 } }],
    marketingOptIn: { type: Boolean, default: false },
    notify: { sms: { type: Boolean, default: false }, whatsapp: { type: Boolean, default: false } },
    createAccountRequested: { type: Boolean, default: false },
    acceptedTermsAt: { type: Date, required: true },
    currency: { type: String, enum: ["USD"], default: "USD" },
    totals: {
      subtotalCents: { type: Number, required: true },
      discountCents: { type: Number, default: 0 },
      loyaltyDiscountCents: { type: Number, default: 0 },
      shippingCents: { type: Number, required: true },
      taxCents: { type: Number, required: true },
      taxLabel: String,
      taxBasisPoints: { type: Number, default: 0 },
      totalCents: { type: Number, required: true },
    },
    coupon: { code: String, type: { type: String }, discountCents: Number, freeShipping: Boolean },
    loyalty: { pointsRedeemed: { type: Number, default: 0 }, pointsToEarn: { type: Number, default: 0 }, earnedAt: Date, pointsReversed: { type: Number, default: 0 } },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: "pending", index: true },
    orderStatus: { type: String, enum: ORDER_STATUSES, default: "pending_payment", index: true },
    fulfilmentStatus: { type: String, enum: FULFILMENT_STATUSES, default: "unfulfilled" },
    payment: { provider: String, sessionId: { type: String, index: true, sparse: true }, paymentId: String, paidAt: Date, amountCents: Number },
    tracking: { carrier: String, number: String, url: String },
    reservation: {
      state: { type: String, enum: ["held", "committed", "released"], default: "held" },
      expiresAt: { type: Date, required: true },
      holds: [{ _id: false, product: Schema.Types.ObjectId, variantId: Schema.Types.ObjectId, quantity: Number }],
    },
    restocked: [{ _id: false, product: Schema.Types.ObjectId, variantId: Schema.Types.ObjectId, quantity: Number }],
    restockVersion: { type: Number, default: 0 },
    cart: Schema.Types.ObjectId,
    statusTokenHash: { type: String, required: true },
    flags: [String],
    history: [{ _id: false, at: { type: Date, default: Date.now }, text: String }],
  },
  { timestamps: true },
);
schema.index({ createdAt: -1 });
schema.index({ "reservation.state": 1, "reservation.expiresAt": 1, paymentStatus: 1 });

export const Order: Model<IOrder> = (models.Order as Model<IOrder>) || model<IOrder>("Order", schema);
