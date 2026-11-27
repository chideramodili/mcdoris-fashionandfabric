import { Schema, model, models, type Model } from "mongoose";

interface ISetting {
  _id: string; // always "store" (one settings record for the whole site)
  data: Record<string, unknown>;
  updatedBy?: string;
}

const schema = new Schema<ISetting>(
  { _id: { type: String, required: true }, data: { type: Schema.Types.Mixed, required: true, default: {} }, updatedBy: String },
  { timestamps: true },
);

export const Setting: Model<ISetting> = (models.Setting as Model<ISetting>) || model<ISetting>("Setting", schema);
