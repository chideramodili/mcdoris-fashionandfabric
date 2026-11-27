import { Schema, model, models, type Model, type Types } from "mongoose";

export interface IContactMessage {
  _id: Types.ObjectId;
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
  language: "en" | "es";
  handled: boolean;
  handledBy?: string;
  handledAt?: Date;
  createdAt: Date;
}

const schema = new Schema<IContactMessage>(
  {
    name: { type: String, required: true, maxlength: 120 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
    phone: { type: String, maxlength: 30 },
    subject: { type: String, maxlength: 150 },
    message: { type: String, required: true, maxlength: 3000 },
    language: { type: String, enum: ["en", "es"], default: "en" },
    handled: { type: Boolean, default: false, index: true },
    handledBy: String,
    handledAt: Date,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
schema.index({ createdAt: -1 });

export const ContactMessage: Model<IContactMessage> = (models.ContactMessage as Model<IContactMessage>) || model<IContactMessage>("ContactMessage", schema);
