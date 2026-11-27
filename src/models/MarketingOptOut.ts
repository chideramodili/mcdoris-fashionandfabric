import { Schema, model, models, type Model } from "mongoose";

/** Email addresses that asked to stop marketing emails (cart reminders, later newsletters). Checked before every marketing send. */
export interface IMarketingOptOut {
  email: string;
  createdAt: Date;
}

const schema = new Schema<IMarketingOptOut>({ email: { type: String, required: true, unique: true, lowercase: true, trim: true } }, { timestamps: { createdAt: true, updatedAt: false } });

export const MarketingOptOut: Model<IMarketingOptOut> = (models.MarketingOptOut as Model<IMarketingOptOut>) || model<IMarketingOptOut>("MarketingOptOut", schema);
