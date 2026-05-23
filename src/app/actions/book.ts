"use server";

import { z } from "zod";
import { db } from "@/db/client";
import { bookings, services } from "@/db/schema";
import { stripe } from "@/lib/stripe";
import { addMinutes } from "date-fns";
import { and, eq, gte, inArray, lt } from "drizzle-orm";
import { redirect } from "next/navigation";

// Pending bookings auto-expire after this many minutes.
// Must be >= 30: Stripe's checkout `expires_at` minimum is 30 min, and we keep
// the DB hold aligned with it to avoid a stale-payment-overrides-cancellation race.
const HOLD_MIN = 30;

const Input = z.object({
  serviceId: z.string().uuid(),
  startIso: z.string().datetime(),
  clientName: z.string().min(1).max(80),
  clientPhone: z.string().min(7).max(40),
  clientEmail: z.string().email(),
});

export type BookActionInput = z.infer<typeof Input>;

export async function createBookingAndCheckout(raw: BookActionInput) {
  const input = Input.parse(raw);
  const startAt = new Date(input.startIso);

  // 1. Fetch service
  const [service] = await db
    .select()
    .from(services)
    .where(and(eq(services.id, input.serviceId), eq(services.active, true)))
    .limit(1);
  if (!service) throw new Error("Service not found");

  const endAt = addMinutes(startAt, service.durationMin);

  // 2. Race-safe insert: check for conflicts inside a transaction.
  //    The partial unique index on start_at (status in pending|confirmed)
  //    is the ultimate guard — if two requests sneak past the SELECT, the
  //    second INSERT throws and we tell the user.
  let bookingId: string;
  try {
    bookingId = await db.transaction(async (tx) => {
      const conflicts = await tx
        .select({ id: bookings.id })
        .from(bookings)
        .where(
          and(
            // any pending/confirmed booking that overlaps our window
            inArray(bookings.status, ["pending", "confirmed"]),
            lt(bookings.startAt, endAt),
            gte(bookings.endAt, startAt),
          ),
        )
        .limit(1);

      if (conflicts.length > 0) {
        throw new ConflictError("That slot was just taken — please pick another.");
      }

      const [row] = await tx
        .insert(bookings)
        .values({
          serviceId: service.id,
          startAt,
          endAt,
          clientName: input.clientName,
          clientPhone: input.clientPhone,
          clientEmail: input.clientEmail,
          status: "pending",
          holdExpiresAt: addMinutes(new Date(), HOLD_MIN),
        })
        .returning({ id: bookings.id });
      return row.id;
    });
  } catch (e: any) {
    if (e instanceof ConflictError) throw e;
    // unique violation = race we lost
    if (e?.code === "23505") {
      throw new ConflictError("That slot was just taken — please pick another.");
    }
    throw e;
  }

  // 3. Create Stripe Checkout session. Pass our booking id in metadata so
  //    the webhook can confirm the right row.
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    customer_email: input.clientEmail,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "cad",
          unit_amount: service.priceCents,
          product_data: {
            name: service.name,
            description: `${service.durationMin} min — ${startAt.toLocaleString("en-CA", {
              timeZone: process.env.BARBER_TIMEZONE,
            })}`,
          },
        },
      },
    ],
    metadata: { bookingId },
    payment_intent_data: { metadata: { bookingId } },
    expires_at: Math.floor(Date.now() / 1000) + HOLD_MIN * 60,
    success_url: `${process.env.NEXT_PUBLIC_APP_URL}/book/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/?cancelled=1`,
  });

  // Persist the session id for traceability
  await db
    .update(bookings)
    .set({ stripeSessionId: session.id })
    .where(eq(bookings.id, bookingId));

  if (!session.url) throw new Error("Stripe session has no URL");
  redirect(session.url);
}

class ConflictError extends Error {}
