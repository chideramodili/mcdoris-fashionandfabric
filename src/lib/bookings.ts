import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { Types } from "mongoose";
import { connectDb } from "./db";
import { ApiError } from "./errors";
import { pick, type Lang } from "./catalogue";
import { CELL_MINUTES, cellStarts, slotsForDate, type Busy, type ServiceTiming, type SlotRules } from "./slots";
import type { BookingSettings } from "./settings";
import { addDays, localParts, zonedToUtc } from "./time";
import { nextSequence } from "../models/Counter";
import { ACTIVE_BOOKING, Booking, type IBooking } from "../models/Booking";
import { BookingLock } from "../models/BookingLock";
import { Service, type IService } from "../models/Service";

const MIN = 60000;
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export const rulesFrom = (b: BookingSettings): SlotRules => ({ tz: b.timezone, hours: b.hours, closedDates: b.closedDates, slotMinutes: b.slotMinutes, leadHours: b.leadHours, maxDaysAhead: b.maxDaysAhead });
export const timingOf = (s: Pick<IService, "durationMinutes" | "bufferMinutes" | "capacity">): ServiceTiming => ({ durationMinutes: s.durationMinutes, bufferMinutes: s.bufferMinutes, capacity: s.capacity });

/** Placeholder services (names from the client's list). Durations and prices are NOT confirmed; staff edit them in the admin. */
const DEFAULT_SERVICES = [
  { slug: "fashion-consultancy", name: { en: "Fashion Consultancy", es: "Asesoría de moda" }, durationMinutes: 60, sortOrder: 1 },
  { slug: "sewing-in-action", name: { en: "Sewing in Action", es: "Costura en acción" }, durationMinutes: 60, sortOrder: 2 },
  { slug: "alterations", name: { en: "Alterations", es: "Arreglos y ajustes" }, durationMinutes: 30, sortOrder: 3 },
  { slug: "head-tying", name: { en: "Head Tying", es: "Atado de pañuelo para la cabeza" }, durationMinutes: 30, sortOrder: 4 },
];

/** Creates the four starting services the first time the list is needed. Safe to run many times. */
export async function ensureDefaultServices(): Promise<void> {
  await connectDb();
  if (await Service.estimatedDocumentCount()) return;
  await Promise.all(DEFAULT_SERVICES.map((s) => Service.updateOne({ slug: s.slug }, { $setOnInsert: { ...s, bufferMinutes: 0, capacity: 1, active: true, description: {} } }, { upsert: true }).catch(() => undefined)));
}

export async function busyFor(serviceId: Types.ObjectId, from: Date, to: Date): Promise<Busy[]> {
  await connectDb();
  const list = await Booking.find({ service: serviceId, status: { $in: ACTIVE_BOOKING }, start: { $lt: to }, lockEnd: { $gt: from } }).select("start lockEnd").lean();
  return list.map((b) => ({ start: b.start, lockEnd: b.lockEnd }));
}

/** Free slots for `days` days starting at `from` (shop-local dates). */
export async function availability(service: IService, from: string, days: number, settings: BookingSettings, now = new Date()) {
  const rules = rulesFrom(settings);
  const winStart = zonedToUtc(from, "00:00", rules.tz);
  const winEnd = zonedToUtc(addDays(from, days), "00:00", rules.tz);
  const busy = await busyFor(service._id, new Date(winStart.getTime() - 24 * 60 * MIN), new Date(winEnd.getTime() + 24 * 60 * MIN));
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(from, i);
    return { date, slots: slotsForDate(date, rules, timingOf(service), busy, now) };
  });
}

/** Tries each lane in turn; returns the lane that got all its cells, or null if every lane is taken. */
async function acquireLocks(serviceId: Types.ObjectId, bookingId: Types.ObjectId, start: Date, lockEnd: Date, capacity: number): Promise<number | null> {
  const cells = cellStarts(start, lockEnd);
  const expiresAt = new Date(lockEnd.getTime() + 24 * 60 * 60 * MIN);
  for (let lane = 0; lane < capacity; lane++) {
    try {
      await BookingLock.insertMany(cells.map((c) => ({ key: `${serviceId}|${c}|${lane}`, booking: bookingId, expiresAt })), { ordered: true });
      return lane;
    } catch (err) {
      await BookingLock.deleteMany({ booking: bookingId }); // undo the cells this attempt did get
      if ((err as { code?: number }).code !== 11000 && !(err as { writeErrors?: unknown[] }).writeErrors) throw err;
    }
  }
  return null;
}

export const releaseLocks = (bookingId: Types.ObjectId | string) => BookingLock.deleteMany({ booking: bookingId });

export type NewBooking = {
  service: IService;
  start: Date;
  customer: { name: string; email: string; phone: string };
  notes?: string;
  notify?: { sms: boolean; whatsapp: boolean };
  userId?: Types.ObjectId;
  language: Lang;
  source: "online" | "staff";
  status: "pending" | "confirmed";
  settings: BookingSettings;
  now?: Date;
};

const taken = () => new ApiError(409, "SLOT_TAKEN", "Sorry, that time was just taken. Please choose another time.");

/** Creates a booking. Online bookings must be one of the offered slots; staff bookings skip hours/notice rules. */
export async function createBooking(n: NewBooking): Promise<{ booking: IBooking; manageToken: string }> {
  await connectDb();
  const now = n.now ?? new Date();
  const t = timingOf(n.service);
  const end = new Date(n.start.getTime() + t.durationMinutes * MIN);
  const lockEnd = new Date(end.getTime() + t.bufferMinutes * MIN);

  if (n.start.getTime() % (CELL_MINUTES * MIN) !== 0) throw new ApiError(422, "VALIDATION_ERROR", "Start time must be on a 5-minute mark.", { start: "Invalid time" });

  if (n.source === "online") {
    const local = localParts(n.start, n.settings.timezone);
    const offered = await availability(n.service, local.date, 1, n.settings, now);
    if (!offered[0]!.slots.some((s) => s.start.getTime() === n.start.getTime())) throw taken();
    // Stop one person (or a bot) from holding many future slots.
    const open = await Booking.countDocuments({ "customer.email": n.customer.email, status: { $in: ACTIVE_BOOKING }, start: { $gt: now } });
    if (open >= 5) throw new ApiError(409, "LIMIT_REACHED", "You already have several upcoming bookings. Please call us to add more.");
  }

  const id = new Types.ObjectId();
  const lane = await acquireLocks(n.service._id, id, n.start, lockEnd, t.capacity);
  if (lane === null) throw taken();

  const raw = randomBytes(24).toString("base64url");
  try {
    const number = `BK-${await nextSequence("booking")}`;
    const booking = await Booking.create({
      _id: id,
      number,
      service: n.service._id,
      serviceSlug: n.service.slug,
      serviceName: { en: n.service.name.en, es: n.service.name.es },
      priceCents: n.service.priceCents,
      start: n.start,
      end,
      lockEnd,
      lane,
      customer: n.customer,
      user: n.userId,
      notes: n.notes,
      notify: n.notify,
      status: n.status,
      source: n.source,
      language: n.language,
      manageTokenHash: sha256(raw),
      history: [{ at: now, text: n.source === "staff" ? "Booking entered by staff" : "Booked online" }],
    });
    return { booking: booking.toObject() as IBooking, manageToken: raw };
  } catch (err) {
    await releaseLocks(id).catch((e) => console.error("Could not release booking locks:", e));
    throw err;
  }
}

export function tokenOk(b: Pick<IBooking, "manageTokenHash">, token: string): boolean {
  const a = Buffer.from(sha256(token));
  const c = Buffer.from(b.manageTokenHash);
  return a.length === c.length && timingSafeEqual(a, c);
}

/** Customers may cancel online until `cancelHoursBefore` hours before the start. */
export function canCustomerCancel(b: Pick<IBooking, "status" | "start">, settings: BookingSettings, now = new Date()): boolean {
  return (b.status === "pending" || b.status === "confirmed") && b.start.getTime() - now.getTime() >= settings.cancelHoursBefore * 60 * MIN;
}

/** Cancels (idempotent) and frees the time. Returns false if it was already not active. */
export async function cancelBooking(id: Types.ObjectId | string, why: string): Promise<boolean> {
  await connectDb();
  const prev = await Booking.findOneAndUpdate({ _id: id, status: { $in: ACTIVE_BOOKING } }, { $set: { status: "cancelled" }, $push: { history: { at: new Date(), text: why } } }, { new: false });
  if (!prev) return false;
  await releaseLocks(prev._id);
  return true;
}

export function publicBooking(b: IBooking, lang: Lang, settings: BookingSettings) {
  return {
    number: b.number,
    status: b.status,
    service: { slug: b.serviceSlug, name: pick(b.serviceName, lang) },
    start: b.start.toISOString(),
    end: b.end.toISOString(),
    timezone: settings.timezone,
    price: b.priceCents != null ? { amount: b.priceCents, currency: "USD" as const } : null,
    customer: { name: b.customer.name, email: b.customer.email, phone: b.customer.phone },
    notes: b.notes ?? null,
    canCancel: canCustomerCancel(b, settings),
  };
}

export function adminBooking(b: IBooking) {
  return {
    number: b.number,
    status: b.status,
    source: b.source,
    service: { slug: b.serviceSlug, name: b.serviceName },
    start: b.start.toISOString(),
    end: b.end.toISOString(),
    price: b.priceCents != null ? { amount: b.priceCents, currency: "USD" as const } : null,
    customer: b.customer,
    notes: b.notes ?? null,
    language: b.language,
    accountId: b.user ? String(b.user) : null,
    createdAt: b.createdAt.toISOString(),
    history: b.history.map((h) => ({ at: h.at.toISOString(), text: h.text })),
  };
}

export function publicService(s: IService, lang: Lang) {
  return {
    slug: s.slug,
    name: pick(s.name, lang),
    description: pick(s.description, lang) || null,
    image: s.image ?? null,
    durationMinutes: s.durationMinutes,
    price: s.priceCents != null ? { amount: s.priceCents, currency: "USD" as const } : null, // null = price on request
  };
}

export function adminService(s: IService) {
  return { id: String(s._id), slug: s.slug, name: s.name, description: s.description ?? {}, image: s.image ?? null, durationMinutes: s.durationMinutes, bufferMinutes: s.bufferMinutes, priceCents: s.priceCents ?? null, capacity: s.capacity, active: s.active, sortOrder: s.sortOrder };
}
