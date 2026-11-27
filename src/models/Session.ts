import { Schema, model, models, type Model, type Types } from "mongoose";

export interface ISession {
  tokenHash: string; // sha256 of the cookie token; the raw token is never stored
  user: Types.ObjectId;
  kind: "customer" | "admin";
  ip?: string;
  userAgent?: string;
  expiresAt: Date;
  createdAt: Date;
}

const schema = new Schema<ISession>(
  {
    tokenHash: { type: String, required: true, unique: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    kind: { type: String, enum: ["customer", "admin"], required: true },
    ip: String,
    userAgent: { type: String, maxlength: 300 },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const Session: Model<ISession> = (models.Session as Model<ISession>) || model<ISession>("Session", schema);
