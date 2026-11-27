import { after } from "next/server";
import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { parseLang } from "@/lib/catalogue";
import { connectDb } from "@/lib/db";
import { json, readJson, route } from "@/lib/errors";
import { notifyContact } from "@/lib/notifications";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { ContactMessage } from "@/models/ContactMessage";

export const dynamic = "force-dynamic";

const text = (max: number) => z.string().trim().max(max);
const schema = z
  .object({
    name: text(120).min(1, "Required"),
    email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
    phone: text(30).optional(),
    subject: text(150).optional(),
    message: text(3000).min(10, "Please write a little more"),
    website: z.string().max(200).optional(), // hidden "honeypot" field: real visitors leave it empty
  })
  .strict();

export const POST = route(async (req) => {
  assertCsrf(req);
  await rateLimit("contact", clientIp(req), 5, 60 * 60);
  const { website, ...m } = await readJson(req, schema);
  if (website) return json({ ok: true }); // a bot filled the hidden field: pretend it worked, store nothing
  await connectDb();
  await ContactMessage.create({ ...m, language: parseLang(req.nextUrl.searchParams.get("lang")) });
  after(() => notifyContact(m).catch((e) => console.error("Contact email failed:", e)));
  return json({ ok: true }, { status: 201 });
});
