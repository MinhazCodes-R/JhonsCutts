"use server";

import { z } from "zod";
import { addMinutes } from "date-fns";
import { and, eq, gte, inArray, lt, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { bookings, services } from "@/db/schema";
import { stripe } from "@/lib/stripe";
import { verifyToken } from "@/lib/manage-token";

const DEFAULT_CUTOFF_HOURS = 24;

class ManageError extends Error {}

function cutoffHours(): number {
  const raw = process.env.CANCEL_CUTOFF_HOURS;
  const n = raw ? Number(raw) : DEFAULT_CUTOFF_HOURS;
  return Number.isFinite(n) ? n : DEFAULT_CUTOFF_HOURS;
}

async function loadByToken(token: string) {
  const bookingId = verifyToken(token);
  if (!bookingId) throw new ManageError("Invalid or expired link");
  const [row] = await db
    .select({ booking: bookings, service: services })
    .from(bookings)
    .innerJoin(services, eq(services.id, bookings.serviceId))
    .where(eq(bookings.id, bookingId))
    .limit(1);
  if (!row) throw new ManageError("Booking not found");
  return row;
}

export async function cancelBooking(token: string, _formData?: FormData) {
  const { booking } = await loadByToken(token);

  if (booking.status === "cancelled") {
    redirect(`/manage/${token}?cancelled=1`);
  }
  if (booking.status === "expired") throw new ManageError("Booking has expired");
  if (booking.startAt.getTime() <= Date.now()) {
    throw new ManageError("Booking has already started");
  }

  const hoursUntil = (booking.startAt.getTime() - Date.now()) / 3_600_000;
  const refundable = hoursUntil >= cutoffHours() && booking.status === "confirmed";

  let refunded = false;
  if (refundable && booking.stripePaymentIntentId) {
    await stripe.refunds.create({ payment_intent: booking.stripePaymentIntentId });
    refunded = true;
  }

  await db
    .update(bookings)
    .set({ status: "cancelled", cancelledAt: new Date() })
    .where(eq(bookings.id, booking.id));

  revalidatePath(`/manage/${token}`);
  redirect(`/manage/${token}?cancelled=${refunded ? "refunded" : "1"}`);
}

const RescheduleInput = z.object({
  token: z.string(),
  startIso: z.string().datetime(),
});

export async function rescheduleBooking(raw: z.infer<typeof RescheduleInput>) {
  const input = RescheduleInput.parse(raw);
  const { booking, service } = await loadByToken(input.token);

  if (booking.status !== "confirmed") {
    throw new ManageError("Only confirmed bookings can be rescheduled");
  }
  const hoursUntil = (booking.startAt.getTime() - Date.now()) / 3_600_000;
  if (hoursUntil < cutoffHours()) {
    throw new ManageError(
      `Bookings can only be changed at least ${cutoffHours()}h in advance`,
    );
  }

  const newStart = new Date(input.startIso);
  if (newStart.getTime() <= Date.now()) {
    throw new ManageError("Pick a time in the future");
  }
  const newEnd = addMinutes(newStart, service.durationMin);

  try {
    await db.transaction(async (tx) => {
      const conflicts = await tx
        .select({ id: bookings.id })
        .from(bookings)
        .where(
          and(
            inArray(bookings.status, ["pending", "confirmed"]),
            ne(bookings.id, booking.id),
            lt(bookings.startAt, newEnd),
            gte(bookings.endAt, newStart),
          ),
        )
        .limit(1);
      if (conflicts.length > 0) {
        throw new ManageError("That slot was just taken — please pick another.");
      }
      await tx
        .update(bookings)
        .set({ startAt: newStart, endAt: newEnd })
        .where(eq(bookings.id, booking.id));
    });
  } catch (e: any) {
    if (e instanceof ManageError) throw e;
    if (e?.code === "23505") {
      throw new ManageError("That slot was just taken — please pick another.");
    }
    throw e;
  }

  revalidatePath(`/manage/${input.token}`);
  redirect(`/manage/${input.token}?rescheduled=1`);
}
