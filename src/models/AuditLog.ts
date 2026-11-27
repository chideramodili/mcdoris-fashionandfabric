import { Schema, model, models, type Model, type Types } from "mongoose";

export interface IAuditLog {
  actor?: Types.ObjectId;
  actorEmail?: string;
  action: string; // e.g. "auth.admin_login", "product.update", "order.refund"
  entity?: string;
  entityId?: string;
  before?: unknown;
  after?: unknown;
  ip?: string;
  userAgent?: string;
  createdAt: Date;
}

const schema = new Schema<IAuditLog>(
  {
    actor: { type: Schema.Types.ObjectId, ref: "User", index: true },
    actorEmail: String,
    action: { type: String, required: true, index: true },
    entity: String,
    entityId: String,
    before: Schema.Types.Mixed,
    after: Schema.Types.Mixed,
    ip: String,
    userAgent: { type: String, maxlength: 300 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
schema.index({ entity: 1, entityId: 1, createdAt: -1 });

// Append-only: refuse any update or delete through Mongoose.
for (const op of ["updateOne", "updateMany", "findOneAndUpdate", "findOneAndDelete", "deleteOne", "deleteMany", "replaceOne"] as const) {
  schema.pre(op, function () {
    throw new Error("Audit log entries are append-only.");
  });
}

export const AuditLog: Model<IAuditLog> = (models.AuditLog as Model<IAuditLog>) || model<IAuditLog>("AuditLog", schema);
