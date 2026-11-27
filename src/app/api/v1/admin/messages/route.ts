import { connectDb } from "@/lib/db";
import { json, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { ContactMessage, type IContactMessage } from "@/models/ContactMessage";

export const dynamic = "force-dynamic";

/** Messages from the website contact form. ?handled=true|false &page= */
export const GET = route(async (req) => {
  await requireStaff(req, { roles: rolesFor("messages.read") });
  const sp = req.nextUrl.searchParams;
  const filter: Record<string, unknown> = {};
  if (sp.get("handled") === "true") filter.handled = true;
  if (sp.get("handled") === "false") filter.handled = false;
  const page = Math.max(1, Number(sp.get("page")) || 1);
  await connectDb();
  const [list, total, unhandled] = await Promise.all([
    ContactMessage.find(filter).sort({ createdAt: -1 }).skip((page - 1) * 50).limit(50).lean<IContactMessage[]>(),
    ContactMessage.countDocuments(filter),
    ContactMessage.countDocuments({ handled: false }),
  ]);
  return json({
    messages: list.map((m) => ({ id: String(m._id), name: m.name, email: m.email, phone: m.phone ?? null, subject: m.subject ?? null, message: m.message, language: m.language, handled: m.handled, handledBy: m.handledBy ?? null, handledAt: m.handledAt?.toISOString() ?? null, createdAt: m.createdAt.toISOString() })),
    page,
    pageSize: 50,
    total,
    unhandled,
  });
});
