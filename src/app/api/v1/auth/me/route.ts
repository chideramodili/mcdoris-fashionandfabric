import { json, route } from "@/lib/errors";
import { requireUser } from "@/lib/session";
import { publicUser } from "@/models/User";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  const user = await requireUser(req);
  return json({ user: publicUser(user) });
});
