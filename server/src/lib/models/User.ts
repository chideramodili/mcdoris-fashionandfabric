import { Schema, model, models, type Model, type Types } from "mongoose";

export const STAFF_ROLES = ["owner", "manager", "staff", "support"] as const;
export const ROLES = ["customer", ...STAFF_ROLES] as const;
export type Role = (typeof ROLES)[number];

export interface IUser {
  _id: Types.ObjectId;
  email: string;
  passwordHash: string;
  name: string;
  phone?: string;
  role: Role;
  status: "active" | "disabled";
  emailVerified: boolean;
  mustChangePassword: boolean;
  language: "en" | "es";
  marketingConsent: boolean;
  loyaltyPoints: number;
  failedLogins: number;
  lockUntil?: Date;
  lastLoginAt?: Date;
  /** Two-step sign-in (staff only). Never returned by the API. */
  twoFactor?: { enabled: boolean; secretEnc?: string; pendingSecretEnc?: string; recoveryHashes: string[]; enabledAt?: Date; lastStep?: number };
  createdAt: Date;
  updatedAt: Date;
}

const schema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    passwordHash: { type: String, required: true, select: false },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, trim: true, maxlength: 30 },
    role: { type: String, enum: ROLES, default: "customer", index: true },
    status: { type: String, enum: ["active", "disabled"], default: "active" },
    emailVerified: { type: Boolean, default: false },
    mustChangePassword: { type: Boolean, default: false },
    language: { type: String, enum: ["en", "es"], default: "en" },
    marketingConsent: { type: Boolean, default: false },
    loyaltyPoints: { type: Number, default: 0, min: 0, validate: Number.isInteger },
    failedLogins: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, select: false },
    lastLoginAt: Date,
    twoFactor: {
      type: { enabled: { type: Boolean, default: false }, secretEnc: String, pendingSecretEnc: String, recoveryHashes: { type: [String], default: [] }, enabledAt: Date, lastStep: Number },
      select: false,
      _id: false,
    },
  },
  { timestamps: true },
);

export const User: Model<IUser> = (models.User as Model<IUser>) || model<IUser>("User", schema);

/** Safe shape for API responses. Never includes hash or lock fields. */
export function publicUser(u: Pick<IUser, "_id" | "email" | "name" | "phone" | "role" | "language" | "marketingConsent" | "emailVerified" | "loyaltyPoints" | "mustChangePassword">) {
  return {
    id: String(u._id),
    email: u.email,
    name: u.name,
    phone: u.phone ?? null,
    role: u.role,
    language: u.language,
    marketingConsent: u.marketingConsent,
    emailVerified: u.emailVerified,
    loyaltyPoints: u.loyaltyPoints,
    mustChangePassword: u.mustChangePassword ?? false,
  };
}
