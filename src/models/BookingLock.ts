import { Schema, model, models, type Model, type Types } from "mongoose";

/**
 * One row per 5-minute cell of a booking. The unique key makes double-booking impossible even when two customers
 * click at the same moment: the second insert fails.
 */
export interface IBookingLock {
  key: string; // service|cellStartMs|lane
  booking: Types.ObjectId;
  expiresAt: Date;
}

const schema = new Schema<IBookingLock>({
  key: { type: String, required: true, unique: true },
  booking: { type: Schema.Types.ObjectId, required: true, index: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});

export const BookingLock: Model<IBookingLock> = (models.BookingLock as Model<IBookingLock>) || model<IBookingLock>("BookingLock", schema);
