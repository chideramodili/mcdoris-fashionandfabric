import { connectDb } from "@/lib/db";
import { assertCsrf } from "@/lib/csrf";
import { json, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { CloverConnection } from "@/models/CloverConnection";

export const dynamic = "force-dynamic";

/** Owner only. Forgets the saved Clover connection and turns the sync off. Product links are kept. */
export const POST = route(async (req) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("clover.connect") });
  await connectDb();
  await CloverConnection.updateOne(
    { key: "main" },
    { $set: { enabled: false, needsReconnect: false }, $unset: { accessTokenEnc: "", refreshTokenEnc: "", accessExpiresAt: "", refreshExpiresAt: "", merchantId: "", connectedAt: "", connectedByEmail: "", pendingStateHash: "" } },
  );
  await audit(req, actor, "clover.disconnect", { entity: "clover", entityId: "main" });
  return json({ ok: true });
});
