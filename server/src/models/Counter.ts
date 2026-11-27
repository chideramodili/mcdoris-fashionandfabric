import { Schema, model, models, type Model } from "mongoose";

interface ICounter {
  _id: string;
  seq: number;
}

const schema = new Schema<ICounter>({ _id: { type: String, required: true }, seq: { type: Number, required: true, default: 0 } });

export const Counter: Model<ICounter> = (models.Counter as Model<ICounter>) || model<ICounter>("Counter", schema);

/** Atomic, gap-free-ish sequence (never repeats). Order numbers start at MD-100001. */
export async function nextSequence(name: string, start = 100000): Promise<number> {
  const doc = await Counter.findOneAndUpdate({ _id: name }, { $inc: { seq: 1 }, $setOnInsert: {} }, { upsert: true, new: true });
  if (doc.seq <= start) {
    const bumped = await Counter.findOneAndUpdate({ _id: name, seq: { $lte: start } }, { $set: { seq: start + 1 } }, { new: true });
    if (bumped) return bumped.seq;
    return (await Counter.findById(name))!.seq;
  }
  return doc.seq;
}
