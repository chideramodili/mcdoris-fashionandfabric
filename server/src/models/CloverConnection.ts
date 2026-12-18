import { Schema, model, models, type Model } from "mongoose";

/** One row ("main"): how this site is connected to the shop's Clover, and the state of the stock sync. */
export interface ICloverConnection {
  key: "main";
  merchantId?: string;
  accessTokenEnc?: string; // encrypted, never sent to any browser
  refreshTokenEnc?: string;
  accessExpiresAt?: Date;
  refreshExpiresAt?: Date;
  connectedAt?: Date;
  connectedByEmail?: string;
  needsReconnect: boolean;
  enabled: boolean; // the stock sync is only active when this is on
  pendingStateHash?: string; // the "Connect Clover" attempt in progress (single use)
  pendingStateExpiresAt?: Date;
  refreshLockUntil?: Date;
  syncLockUntil?: Date;
  lastSyncAt?: Date;
  lastSummary?: Record<string, unknown>;
  lastError?: string;
}

const schema = new Schema<ICloverConnection>(
  {
    key: { type: String, enum: ["main"], default: "main", unique: true },
    merchantId: String,
    accessTokenEnc: String,
    refreshTokenEnc: String,
    accessExpiresAt: Date,
    refreshExpiresAt: Date,
    connectedAt: Date,
    connectedByEmail: String,
    needsReconnect: { type: Boolean, default: false },
    enabled: { type: Boolean, default: false },
    pendingStateHash: String,
    pendingStateExpiresAt: Date,
    refreshLockUntil: Date,
    syncLockUntil: Date,
    lastSyncAt: Date,
    lastSummary: Schema.Types.Mixed,
    lastError: String,
  },
  { timestamps: true },
);

export const CloverConnection: Model<ICloverConnection> = (models.CloverConnection as Model<ICloverConnection>) || model<ICloverConnection>("CloverConnection", schema);
