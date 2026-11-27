import { Schema, model, models, type Model, type Types } from "mongoose";

export interface IReview {
  _id: Types.ObjectId;
  product: Types.ObjectId;
  user: Types.ObjectId;
  authorName: string; // shown publicly, e.g. "Ana O."
  rating: number;
  title?: string;
  body: string;
  status: "pending" | "approved" | "rejected";
  verifiedPurchase: boolean;
  shopReply?: string;
  moderatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const schema = new Schema<IReview>(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    authorName: { type: String, required: true, maxlength: 60 },
    rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
    title: { type: String, maxlength: 100 },
    body: { type: String, required: true, maxlength: 2000 },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending", index: true },
    verifiedPurchase: { type: Boolean, default: false },
    shopReply: { type: String, maxlength: 1000 },
    moderatedBy: String,
  },
  { timestamps: true },
);
schema.index({ product: 1, user: 1 }, { unique: true }); // one review per customer per product
schema.index({ product: 1, status: 1, createdAt: -1 });

export const Review: Model<IReview> = (models.Review as Model<IReview>) || model<IReview>("Review", schema);
