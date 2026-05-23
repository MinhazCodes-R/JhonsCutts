import { addMinutes, format, isBefore, parse, startOfDay } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import { db } from "@/db/client";
import { bookings, blockedSlots, services } from "@/db/schema";
import { and, eq, gte, lt, inArray } from "drizzle-orm";

const TZ = process.env.BARBER_TIMEZONE || "America/Toronto";

// Working hours per day-of-week (0 = Sun ... 6 = Sat).
// Eventually move this to a `barber_hours` table so he can edit from admin.
const HOURS: Record<number, { open: string; close: string } | null> = {
  0: null, // Sun closed
  1: { open: "10:00", close: "19:00" },
  2: { open: "10:00", close: "19:00" },
  3: { open: "10:00", close: "19:00" },
  4: { open: "10:00", close: "20:00" },
  5: { open: "10:00", close: "20:00" },
  6: { open: "09:00", close: "17:00" },
};

const SLOT_STEP_MIN = 15; // grid resolution

export type Slot = {
  startIso: string; // UTC ISO
  label: string; // localized "h:mm a"
  available: boolean;
};

/**
 * Returns all slots for `date` (in barber's TZ), marked available/unavailable,
 * for the given service duration.
 */
export async function getSlotsForDate(date: Date, serviceDurationMin: number): Promise<Slot[]> {
  const localDayStart = toZonedTime(date, TZ);
  const dow = localDayStart.getDay();
  const hours = HOURS[dow];
  if (!hours) return [];

  // Generate candidate slot starts
  const dayKey = format(localDayStart, "yyyy-MM-dd");
  const openLocal = parse(`${dayKey} ${hours.open}`, "yyyy-MM-dd HH:mm", new Date());
  const closeLocal = parse(`${dayKey} ${hours.close}`, "yyyy-MM-dd HH:mm", new Date());

  // Convert local wall-clock times to true UTC
  const openUtc = fromZonedTime(openLocal, TZ);
  const closeUtc = fromZonedTime(closeLocal, TZ);

  const candidates: Date[] = [];
  let cur = openUtc;
  while (isBefore(addMinutes(cur, serviceDurationMin), addMinutes(closeUtc, 1))) {
    candidates.push(cur);
    cur = addMinutes(cur, SLOT_STEP_MIN);
  }

  // Fetch conflicting bookings + blocks for the day
  const dayStartUtc = fromZonedTime(startOfDay(localDayStart), TZ);
  const dayEndUtc = addMinutes(dayStartUtc, 24 * 60);

  const [existingBookings, blocks] = await Promise.all([
    db
      .select({ startAt: bookings.startAt, endAt: bookings.endAt })
      .from(bookings)
      .where(
        and(
          gte(bookings.startAt, dayStartUtc),
          lt(bookings.startAt, dayEndUtc),
          inArray(bookings.status, ["pending", "confirmed"]),
        ),
      ),
    db
      .select()
      .from(blockedSlots)
      .where(and(gte(blockedSlots.startAt, dayStartUtc), lt(blockedSlots.startAt, dayEndUtc))),
  ]);

  const busy = [
    ...existingBookings.map((b) => ({ start: b.startAt, end: b.endAt })),
    ...blocks.map((b) => ({ start: b.startAt, end: b.endAt })),
  ];

  const now = new Date();

  return candidates.map((startUtc) => {
    const endUtc = addMinutes(startUtc, serviceDurationMin);
    const overlaps = busy.some((b) => startUtc < b.end && endUtc > b.start);
    const inPast = isBefore(startUtc, now);
    const localStart = toZonedTime(startUtc, TZ);
    return {
      startIso: startUtc.toISOString(),
      label: format(localStart, "h:mm a"),
      available: !overlaps && !inPast,
    };
  });
}

export async function getServiceById(id: string) {
  const [s] = await db.select().from(services).where(eq(services.id, id)).limit(1);
  return s ?? null;
}
