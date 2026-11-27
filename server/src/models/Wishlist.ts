import { Schema, model, models, type Model, type Types } from "mongoose";

export interface IWishlist {
  user: Types.ObjectId;
  items: { product: Types.ObjectId; addedAt: Date }[];
}

const schema = new Schema<IWishlist>({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  items: [{ _id: false, product: { type: Schema.Types.ObjectId, ref: "Product", required: true }, addedAt: { type: Date, default: Date.now } }],
});

export const Wishlist: Model<IWishlist> = (models.Wishlist as Model<IWishlist>) || model<IWishlist>("Wishlist", schema);
