/**
 * Adds the consultancy and measurement services with the prices the client gave. Safe to run again: a service that
 * already exists (same slug) is left alone, so edits made in the admin are never overwritten.
 *   MONGODB_URI=... npm run seed:services
 *
 * Consultancy: $35 for 30 min, $65 for 1 hour, then $2 per extra minute (90 min = $125, 2 hours = $185).
 * Payment is in the shop, nothing is paid online. Sewing, alterations and head tying are NOT added here yet because
 * the client has not given their prices or lengths; add them in the admin when she does.
 */
import mongoose from "mongoose";
import { Service } from "../src/models/Service";

const note = "Pay in the shop. Walk-ins are welcome too.";
const SERVICES = [
  { slug: "consultancy-30", name: "Outfit & fabric consultancy (30 min)", durationMinutes: 30, priceCents: 3500, sortOrder: 10 },
  { slug: "consultancy-60", name: "Outfit & fabric consultancy (1 hour)", durationMinutes: 60, priceCents: 6500, sortOrder: 11 },
  { slug: "consultancy-90", name: "Outfit & fabric consultancy (1.5 hours)", durationMinutes: 90, priceCents: 12500, sortOrder: 12 },
  { slug: "consultancy-120", name: "Outfit & fabric consultancy (2 hours)", durationMinutes: 120, priceCents: 18500, sortOrder: 13 },
  { slug: "measurement-whatsapp", name: "Measurements over WhatsApp (per person)", durationMinutes: 30, priceCents: 3500, sortOrder: 20 }, // length is a placeholder, confirm with the client
];

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  await mongoose.connect(uri);
  for (const s of SERVICES) {
    const exists = await Service.exists({ slug: s.slug });
    if (exists) {
      console.log(`Skipped ${s.slug} (already there)`);
      continue;
    }
    await Service.create({ slug: s.slug, name: { en: s.name }, description: { en: note }, durationMinutes: s.durationMinutes, bufferMinutes: 0, priceCents: s.priceCents, capacity: 1, active: true, sortOrder: s.sortOrder });
    console.log(`Added ${s.slug}`);
  }
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
