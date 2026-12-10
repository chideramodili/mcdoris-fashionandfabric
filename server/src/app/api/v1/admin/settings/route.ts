import { z } from "zod";
import { assertCsrf } from "@/lib/csrf";
import { json, readJson, route } from "@/lib/errors";
import { rolesFor } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { getSettings, abandonedCartSchema, bookingSchema, messagingSchema, newsletterSchema, paymentsSchema, loyaltySchema, saveSettingsSection, settingsSchema, shippingSchema, storeSchema, taxSchema } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  await requireStaff(req, { roles: rolesFor("settings.read") });
  return json(await getSettings());
});

/**
 * Send one or more whole sections: { store?, shipping?, tax?, loyalty?, booking?, messaging?, abandonedCart?, newsletter?, payments?, languages? }. Each section is validated in full
 * and replaces the saved section. Read with GET first, change what you need, and send the section back.
 */
const patchSchema = z
  .object({
    store: storeSchema.optional(),
    shipping: shippingSchema.optional(),
    tax: taxSchema.optional(),
    loyalty: loyaltySchema.optional(),
    booking: bookingSchema.optional(),
    messaging: messagingSchema.optional(),
    abandonedCart: abandonedCartSchema.optional(),
    newsletter: newsletterSchema.optional(),
    payments: paymentsSchema.optional(),
    languages: settingsSchema.shape.languages.optional(),
  })
  .strict()
  .refine((b) => Object.keys(b).length > 0, "Send at least one section");

export const PATCH = route(async (req) => {
  assertCsrf(req);
  const actor = await requireStaff(req, { roles: rolesFor("settings.write") });
  const body = await readJson(req, patchSchema);
  const before = await getSettings();
  for (const section of ["store", "shipping", "tax", "loyalty", "booking", "messaging", "abandonedCart", "newsletter", "payments", "languages"] as const) {
    if (body[section] !== undefined) await saveSettingsSection(section, body[section], actor.email);
  }
  const after = await getSettings();
  const changed = Object.keys(body);
  await audit(req, actor, "settings.update", {
    entity: "settings",
    entityId: "store",
    before: Object.fromEntries(changed.map((k) => [k, before[k as keyof typeof before]])),
    after: Object.fromEntries(changed.map((k) => [k, after[k as keyof typeof after]])),
  });
  return json(after);
});
