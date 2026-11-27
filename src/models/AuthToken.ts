import { Schema, model, models, type Model, type Types } from "mongoose";

export type AuthTokenType = "verify_email" | "reset_password";

export interface IAuthToken {
  user: Types.ObjectId;
  type: AuthTokenType;
  tokenHash: string; // sha256 of the emailed token; the raw token is never stored
  expiresAt: Date;
  usedAt?: Date;
}

const schema = new Schema<IAuthToken>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: ["verify_email", "reset_password"], required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    usedAt: Date,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const AuthToken: Model<IAuthToken> = (models.AuthToken as Model<IAuthToken>) || model<IAuthToken>("AuthToken", schema);
