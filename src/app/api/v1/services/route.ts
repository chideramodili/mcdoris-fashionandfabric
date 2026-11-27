import { parseLang } from "@/lib/catalogue";
import { ensureDefaultServices, publicService } from "@/lib/bookings";
import { connectDb } from "@/lib/db";
import { json, route } from "@/lib/errors";
import { Service, type IService } from "@/models/Service";

export const dynamic = "force-dynamic";

/** Bookable services (fashion consultancy, sewing in action, alterations, head tying), in display order. */
export const GET = route(async (req) => {
  const lang = parseLang(req.nextUrl.searchParams.get("lang"));
  await ensureDefaultServices();
  await connectDb();
  const list = await Service.find({ active: true }).sort({ sortOrder: 1, createdAt: 1 }).lean<IService[]>();
  return json({ services: list.map((s) => publicService(s, lang)) });
});
