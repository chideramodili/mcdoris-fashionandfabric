import { Schema, model, models, type Model, type Types } from "mongoose";

export const CONTENT_KINDS = ["page", "post", "faq", "banner", "gallery", "job", "testimonial", "deal", "appointment", "order_whatsapp"] as const;
export type ContentKind = (typeof CONTENT_KINDS)[number];

/** One collection for everything staff edit on the site: pages, FAQs, banners, gallery photos, hiring adverts. `data` is validated per kind. */
export interface IContent {
  _id: Types.ObjectId;
  kind: ContentKind;
  key?: string; // page address, e.g. "about"
  data: Record<string, unknown>;
  active: boolean;
  sortOrder: number;
  startsAt?: Date;
  endsAt?: Date;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const schema = new Schema<IContent>(
  {
    kind: { type: String, enum: CONTENT_KINDS, required: true },
    key: { type: String, maxlength: 80 },
    data: { type: Schema.Types.Mixed, required: true },
    active: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
    startsAt: Date,
    endsAt: Date,
    updatedBy: String,
  },
  { timestamps: true },
);
schema.index({ kind: 1, active: 1, sortOrder: 1 });
schema.index({ kind: 1, key: 1 }, { unique: true, partialFilterExpression: { key: { $type: "string" } } });

export const Content: Model<IContent> = (models.Content as Model<IContent>) || model<IContent>("Content", schema);
