import { addDays, dayOfWeek, daysBetween, isDateString, localParts, zonedToUtc } from "./time";

export type DayHours = { day: number; open: string | null; close: string | null }; // day 0 = Sunday
export type Busy = { start: Date; lockEnd: Date }; // a booking's time plus its buffer
export type Slot = { start: Date; end: Date };

/** Locks are kept in 5-minute cells so changing the slot size later never breaks existing bookings. */
export const CELL_MINUTES = 5;
const MIN = 60000;

export type SlotRules = {
  tz: string;
  hours: DayHours[];
  closedDates: string[];
  slotMinutes: number;
  leadHours: number;
  maxDaysAhead: number;
};

export type ServiceTiming = { durationMinutes: number; bufferMinutes: number; capacity: number };

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Free start times on one shop-local date. Pure: the caller supplies the bookings already on the books. */
export function slotsForDate(date: string, rules: SlotRules, svc: ServiceTiming, busy: Busy[], now: Date): Slot[] {
  if (!isDateString(date) || rules.closedDates.includes(date)) return [];
  const today = localParts(now, rules.tz).date;
  const ahead = daysBetween(today, date);
  if (ahead < 0 || ahead > rules.maxDaysAhead) return [];

  const h = rules.hours.find((x) => x.day === dayOfWeek(date));
  if (!h || !h.open || !h.close) return [];
  const open = toMin(h.open);
  const close = toMin(h.close);
  const earliest = now.getTime() + rules.leadHours * 60 * MIN;

  const out: Slot[] = [];
  for (let m = open; m + svc.durationMinutes <= close; m += rules.slotMinutes) {
    const hh = String(Math.floor(m / 60)).padStart(2, "0");
    const mm = String(m % 60).padStart(2, "0");
    const start = zonedToUtc(date, `${hh}:${mm}`, rules.tz);
    if (start.getTime() < earliest) continue;
    const end = new Date(start.getTime() + svc.durationMinutes * MIN);
    const lockEnd = new Date(end.getTime() + svc.bufferMinutes * MIN);
    const overlapping = busy.filter((b) => b.start < lockEnd && b.lockEnd > start).length;
    if (overlapping < svc.capacity) out.push({ start, end });
  }
  return out;
}

/** Several days at once (one bookings query serves them all). */
export function slotsForRange(from: string, days: number, rules: SlotRules, svc: ServiceTiming, busy: Busy[], now: Date) {
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(from, i);
    return { date, slots: slotsForDate(date, rules, svc, busy, now) };
  });
}

/** The 5-minute cells a booking occupies (its time plus buffer). */
export function cellStarts(start: Date, lockEnd: Date): number[] {
  const cells: number[] = [];
  for (let t = start.getTime(); t < lockEnd.getTime(); t += CELL_MINUTES * MIN) cells.push(t);
  return cells;
}
