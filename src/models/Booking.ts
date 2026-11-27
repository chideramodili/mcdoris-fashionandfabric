import { Schema, model, models, type Model, type Types } from "mongoose";

export const BOOKING_STATUSES = ["pending", "confirmed", "cancelled", "completed", "no_show"] as const;
export const ACTIVE_BOOKING = ["pending", "confirmed"] as const;

export interface IBooking {
  _id: Types.ObjectId;
  number: string; // BK-100001
  service: Types.ObjectId;
  serviceSlug: string;
  serviceName: { en: string; es?: string }; // snapshot
  priceCents?: number; // snapshot
  start: Date;
  end: Date;
  lockEnd: Date; // end plus the service's buffer
  lane: number;
  customer: { name: string; email: string; phone: string };
  user?: Types.ObjectId;
  notes?: string;
  notify?: { sms: boolean; whatsapp: boolean };
  status: (typeof BOOKING_STATUSES)[number];
  source: "online" | "staff";
  language: "en" | "es";
  manageTokenHash: string;
  reminderSentAt?: Date;
  history: { at: Date; text: string }[];
  createdAt: Date;
  updatedAt: Date;
}

const schema = new Schema<IBooking>(
  {
    number: { type: String, required: true, unique: true },
    service: { type: Schema.Types.ObjectId, ref: "Service", required: true },
    serviceSlug: { type: String, required: true },
    serviceName: { en: { type: String, required: true }, es: String },
    priceCents: Number,
    start: { type: Date, required: true },
    end: { type: Date, required: true },
    lockEnd: { type: Date, required: true },
    lane: { type: Number, default: 0 },
    customer: { name: { type: String, required: true, maxlength: 120 }, email: { type: String, required: true, lowercase: true, trim: true }, phone: { type: String, required: true, maxlength: 30 } },
    user: { type: Schema.Types.ObjectId, ref: "User", index: true },
    notes: { type: String, maxlength: 500 },
    notify: { sms: { type: Boolean, default: false }, whatsapp: { type: Boolean, default: false } },
    status: { type: String, enum: BOOKING_STATUSES, default: "confirmed", index: true },
    source: { type: String, enum: ["online", "staff"], default: "online" },
    language: { type: String, enum: ["en", "es"], default: "en" },
    manageTokenHash: { type: String, required: true },
    reminderSentAt: Date,
    history: [{ _id: false, at: { type: Date, default: Date.now }, text: String }],
  },
  { timestamps: true },
);
schema.index({ service: 1, start: 1 });
schema.index({ start: 1, status: 1 });
schema.index({ "customer.email": 1, start: -1 });

export const Booking: Model<IBooking> = (models.Booking as Model<IBooking>) || model<IBooking>("Booking", schema);
