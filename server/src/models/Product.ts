import { Schema, model, models, type Model, type Types } from "mongoose";

export const SOLD_BY = ["yard", "set", "unit", "roll", "piece"] as const;
export const BADGES = ["hot", "bestseller", "on_sale", "new", "deal_of_day", "top_viewed"] as const;
export const STOCK_MODES = ["ready_stock", "preorder", "made_to_order"] as const;

const cents = { type: Number, min: 0, validate: { validator: Number.isSafeInteger, message: "must be integer cents" } };
const text = { en: { type: String, trim: true }, es: { type: String, trim: true } };

export interface IProduct {
  _id: Types.ObjectId;
  slug: string;
  code?: string;
  stockAlertLevel: "ok" | "low" | "out";
  /** The matching item in the shop's Clover inventory. While set, Clover's count is the truth for this product's stock. */
  clover?: { itemId: string; linkedAt: Date; linkedBy: "code" | "name" | "manual" };
  name: { en: string; es?: string };
  description?: { en?: string; es?: string };
  category: Types.ObjectId;
  status: "draft" | "published" | "archived";
  images: { url: string; alt?: { en?: string; es?: string }; width?: number; height?: number }[];
  soldBy: (typeof SOLD_BY)[number];
  unitLabel?: { en?: string; es?: string };
  priceCents: number;
  compareAtPriceCents?: number;
  discountPercent?: number;
  minQuantity: number;
  quantityStep: number;
  options: { name: string; values: string[] }[];
  variants: { _id: Types.ObjectId; options: Record<string, string>; priceCents?: number; stock: number; image?: string }[];
  trackStock: boolean;
  stock: number;
  reservedStock: number;
  lowStockThreshold: number;
  stockMode: (typeof STOCK_MODES)[number];
  leadTimeDays?: number;
  badges: (typeof BADGES)[number][];
  brand?: string;
  saleEndsAt?: Date;
  weightOunces?: number;
  dimensionsInches?: { length: number; width: number; height: number };
  seo?: { title?: { en?: string; es?: string }; description?: { en?: string; es?: string } };
  ratingAverage: number;
  ratingCount: number;
  viewCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const schema = new Schema<IProduct>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
    code: { type: String, trim: true, maxlength: 40, index: true },
    stockAlertLevel: { type: String, enum: ["ok", "low", "out"], default: "ok" },
    clover: { _id: false, itemId: { type: String, trim: true }, linkedAt: Date, linkedBy: { type: String, enum: ["code", "name", "manual"] } },
    name: { en: { type: String, required: true, trim: true, maxlength: 200 }, es: { type: String, trim: true, maxlength: 200 } },
    description: { en: { type: String, maxlength: 5000 }, es: { type: String, maxlength: 5000 } },
    category: { type: Schema.Types.ObjectId, ref: "Category", required: true, index: true },
    status: { type: String, enum: ["draft", "published", "archived"], default: "draft", index: true },
    images: [{ _id: false, url: { type: String, required: true }, alt: text, width: Number, height: Number }],
    soldBy: { type: String, enum: SOLD_BY, default: "unit" },
    unitLabel: text,
    priceCents: { ...cents, required: true },
    compareAtPriceCents: cents,
    discountPercent: { type: Number, min: 0, max: 100 },
    minQuantity: { type: Number, default: 1, min: 0.01 },
    quantityStep: { type: Number, default: 1, min: 0.01 },
    options: [{ _id: false, name: { type: String, required: true }, values: [String] }],
    variants: [
      {
        options: { type: Map, of: String, required: true },
        priceCents: cents,
        stock: { type: Number, default: 0, min: 0 },
        image: String,
      },
    ],
    trackStock: { type: Boolean, default: true },
    stock: { type: Number, default: 0, min: 0 },
    reservedStock: { type: Number, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 3, min: 0 },
    stockMode: { type: String, enum: STOCK_MODES, default: "ready_stock" },
    leadTimeDays: { type: Number, min: 0 },
    badges: [{ type: String, enum: BADGES }],
    brand: { type: String, trim: true, maxlength: 80 },
    saleEndsAt: Date,
    weightOunces: { type: Number, min: 0 },
    dimensionsInches: { length: Number, width: Number, height: Number },
    seo: { title: text, description: text },
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    viewCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

schema.index({ "name.en": "text", "name.es": "text", "description.en": "text", "description.es": "text" });
schema.index({ status: 1, category: 1, priceCents: 1 });
schema.index({ badges: 1, status: 1 });
// One Clover item can belong to only one product.
schema.index({ "clover.itemId": 1 }, { unique: true, partialFilterExpression: { "clover.itemId": { $type: "string" } } });

export const Product: Model<IProduct> = (models.Product as Model<IProduct>) || model<IProduct>("Product", schema);
