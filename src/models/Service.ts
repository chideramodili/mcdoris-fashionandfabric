import { Schema, model, models, type Model, type Types } from "mongoose";

export interface IService {
  _id: Types.ObjectId;
  slug: string;
  name: { en: string; es?: string };
  description: { en?: string; es?: string };
  image?: string;
  durationMinutes: number;
  bufferMinutes: number; // gap kept free after each booking
  priceCents?: number; // absent = price on request
  capacity: number; // how many bookings can overlap (people serving at once)
  active: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const schema = new Schema<IService>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { en: { type: String, required: true, maxlength: 120 }, es: { type: String, maxlength: 120 } },
    description: { en: { type: String, maxlength: 2000 }, es: { type: String, maxlength: 2000 } },
    image: { type: String, maxlength: 1000 },
    durationMinutes: { type: Number, required: true, min: 5, max: 600 },
    bufferMinutes: { type: Number, default: 0, min: 0, max: 240 },
    priceCents: { type: Number, min: 0 },
    capacity: { type: Number, default: 1, min: 1, max: 20 },
    active: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const Service: Model<IService> = (models.Service as Model<IService>) || model<IService>("Service", schema);
