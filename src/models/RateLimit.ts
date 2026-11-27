import { Schema, model, models, type Model } from "mongoose";

interface IRateLimit {
  key: string;
  count: number;
  expiresAt: Date;
}

const schema = new Schema<IRateLimit>({
  key: { type: String, required: true, unique: true },
  count: { type: Number, required: true, default: 0 },
  expiresAt: { type: Date, required: true, index: { expires: 0 } }, // TTL: Mongo deletes the row when it expires
});

export const RateLimit: Model<IRateLimit> = (models.RateLimit as Model<IRateLimit>) || model<IRateLimit>("RateLimit", schema);
