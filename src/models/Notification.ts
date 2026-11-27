import { Schema, model, models, type Model, type Types } from "mongoose";

export interface INotification {
  order?: Types.ObjectId;
  type: string; // order_confirmation | order_shipped | staff_new_order ...
  channel: "email" | "sms" | "whatsapp";
  to: string;
  status: "sent" | "failed" | "skipped";
  error?: string;
  providerId?: string;
  createdAt: Date;
}

const schema = new Schema<INotification>(
  {
    order: { type: Schema.Types.ObjectId, ref: "Order", index: true },
    type: { type: String, required: true },
    channel: { type: String, enum: ["email", "sms", "whatsapp"], default: "email" },
    to: { type: String, required: true },
    status: { type: String, enum: ["sent", "failed", "skipped"], required: true, index: true },
    error: { type: String, maxlength: 500 },
    providerId: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const Notification: Model<INotification> = (models.Notification as Model<INotification>) || model<INotification>("Notification", schema);
