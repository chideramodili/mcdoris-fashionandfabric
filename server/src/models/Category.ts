import { Schema, model, models, type Model, type Types } from "mongoose";

export interface ICategory {
  _id: Types.ObjectId;
  slug: string;
  name: { en: string; es?: string };
  description?: { en?: string; es?: string };
  parent: Types.ObjectId | null;
  image?: string;
  sortOrder: number;
  active: boolean;
  showOnHome: boolean;
}

const schema = new Schema<ICategory>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
    name: { en: { type: String, required: true, trim: true, maxlength: 120 }, es: { type: String, trim: true, maxlength: 120 } },
    description: { en: { type: String, maxlength: 1000 }, es: { type: String, maxlength: 1000 } },
    parent: { type: Schema.Types.ObjectId, ref: "Category", default: null, index: true },
    image: String,
    sortOrder: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
    showOnHome: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Category: Model<ICategory> = (models.Category as Model<ICategory>) || model<ICategory>("Category", schema);
