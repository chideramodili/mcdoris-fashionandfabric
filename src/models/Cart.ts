import { Schema, model, models, type Model, type Types } from "mongoose";

export interface ICartItem {
  _id: Types.ObjectId;
  product: Types.ObjectId;
  variantId?: Types.ObjectId;
  quantity: number;
  unitPriceCentsAtAdd: number; // used only to warn the customer if the price changed; real prices are always recalculated
  addedAt: Date;
}

export interface ICart {
  _id: Types.ObjectId;
  user?: Types.ObjectId; // signed-in customer's cart
  tokenHash?: string; // guest cart: sha256 of the cookie token
  items: Types.DocumentArray<ICartItem>;
  couponCode?: string;
  // Set when the visitor starts checkout, so a reminder can be sent if they never pay (only with their consent).
  contactEmail?: string;
  contactLang?: "en" | "es";
  contactConsent?: boolean;
  reminders?: { count: number; lastSentAt?: Date };
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const itemSchema = new Schema<ICartItem>({
  product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
  variantId: Schema.Types.ObjectId,
  quantity: { type: Number, required: true, min: 0.01, max: 10000 },
  unitPriceCentsAtAdd: { type: Number, required: true, min: 0 },
  addedAt: { type: Date, default: Date.now },
});

const schema = new Schema<ICart>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", unique: true, sparse: true },
    tokenHash: { type: String, unique: true, sparse: true },
    items: [itemSchema],
    couponCode: { type: String, maxlength: 30 },
    contactEmail: { type: String, lowercase: true, trim: true, maxlength: 254 },
    contactLang: { type: String, enum: ["en", "es"] },
    contactConsent: Boolean,
    reminders: { count: { type: Number, default: 0 }, lastSentAt: Date },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true },
);

export const Cart: Model<ICart> = (models.Cart as Model<ICart>) || model<ICart>("Cart", schema);
