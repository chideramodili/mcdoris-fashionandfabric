import { Schema, model, models, type Model, type Types } from "mongoose";

export const SUBSCRIBER_STATUSES = ["pending", "confirmed", "unsubscribed"] as const;

/** A newsletter sign-up. Only "confirmed" people (they clicked the link in our email) ever receive a campaign. */
export interface ISubscriber {
  _id: Types.ObjectId;
  email: string;
  status: (typeof SUBSCRIBER_STATUSES)[number];
  language: "en" | "es";
  source?: string; // where they signed up: "footer", "checkout", ...
  tokenHash?: string; // hash of the confirmation link token
  tokenExpiresAt?: Date;
  confirmEmailSentAt?: Date;
  confirmedAt?: Date;
  unsubscribedAt?: Date;
  welcomeCoupon?: string;
  createdAt: Date;
  updatedAt: Date;
}

const schema = new Schema<ISubscriber>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    status: { type: String, enum: SUBSCRIBER_STATUSES, default: "pending", index: true },
    language: { type: String, enum: ["en", "es"], default: "en" },
    source: { type: String, maxlength: 40 },
    tokenHash: { type: String, index: true, sparse: true },
    tokenExpiresAt: Date,
    confirmEmailSentAt: Date,
    confirmedAt: Date,
    unsubscribedAt: Date,
    welcomeCoupon: String,
  },
  { timestamps: true },
);

export const Subscriber: Model<ISubscriber> = (models.Subscriber as Model<ISubscriber>) || model<ISubscriber>("Subscriber", schema);
