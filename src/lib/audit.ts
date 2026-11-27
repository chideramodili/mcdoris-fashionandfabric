import type { NextRequest } from "next/server";
import { connectDb } from "./db";
import { clientIp } from "./rate-limit";
import { AuditLog } from "../models/AuditLog";
import type { IUser } from "../models/User";

export async function audit(
  req: NextRequest,
  actor: Pick<IUser, "_id" | "email"> | null,
  action: string,
  details: { entity?: string; entityId?: string; before?: unknown; after?: unknown; actorEmail?: string } = {},
): Promise<void> {
  try {
    await connectDb();
    await AuditLog.create({
      actor: actor?._id,
      actorEmail: actor?.email ?? details.actorEmail,
      action,
      entity: details.entity,
      entityId: details.entityId,
      before: details.before,
      after: details.after,
      ip: clientIp(req),
      userAgent: req.headers.get("user-agent")?.slice(0, 300),
    });
  } catch (err) {
    // Never block a request because logging failed, but make the failure visible.
    console.error("Audit log write failed:", err);
  }
}
