import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { db } from "@/db/client";
import { bookings, services } from "@/db/schema";
import { eq } from "drizzle-orm";
import { Resend } from "resend";
import { signToken } from "@/lib/manage-token";

// Stripe needs the raw body to verify signatures
export const runtime = "nodejs";

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

export async function POST(req: NextRequest) {
  const body = await req.text();
  const sig = (await headers()).get("stripe-signature");
  if (!sig) return NextResponse.json({ error: "no signature" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err: any) {
    return NextResponse.json({ error: `bad signature: ${err.message}` }, { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const bookingId = session.metadata?.bookingId;
      if (!bookingId) break;

      const [row] = await db
        .update(bookings)
        .set({
          status: "confirmed",
          confirmedAt: new Date(),
          stripePaymentIntentId:
            typeof session.payment_intent === "string" ? session.payment_intent : null,
          amountPaidCents: session.amount_total ?? null,
        })
        .where(eq(bookings.id, bookingId))
        .returning();

      if (row) await notifyConfirmation(row.id);
      break;
    }

    case "checkout.session.expired": {
      const session = event.data.object as Stripe.Checkout.Session;
      const bookingId = session.metadata?.bookingId;
      if (!bookingId) break;
      await db
        .update(bookings)
        .set({ status: "expired" })
        .where(eq(bookings.id, bookingId));
      break;
    }

    case "payment_intent.payment_failed": {
      const pi = event.data.object as Stripe.PaymentIntent;
      const bookingId = pi.metadata?.bookingId;
      if (!bookingId) break;
      await db
        .update(bookings)
        .set({ status: "expired" })
        .where(eq(bookings.id, bookingId));
      break;
    }
  }

  return NextResponse.json({ received: true });
}

async function notifyConfirmation(bookingId: string) {
  if (!resend) return;
  const [b] = await db
    .select({
      booking: bookings,
      service: services,
    })
    .from(bookings)
    .innerJoin(services, eq(services.id, bookings.serviceId))
    .where(eq(bookings.id, bookingId))
    .limit(1);
  if (!b) return;

  const when = b.booking.startAt.toLocaleString("en-CA", {
    timeZone: process.env.BARBER_TIMEZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  const manageUrl = `${process.env.NEXT_PUBLIC_APP_URL}/manage/${signToken(b.booking.id)}`;

  // To client
  await resend.emails.send({
    from: "Marcus Cuts <bookings@yourdomain.com>",
    to: b.booking.clientEmail,
    subject: `Booking confirmed — ${when}`,
    text: `Hey ${b.booking.clientName},\n\nYou're booked for ${b.service.name} on ${when}.\n\nNeed to change or cancel? ${manageUrl}\n\nSee you soon!`,
  });

  // To barber
  if (process.env.NOTIFY_EMAIL) {
    await resend.emails.send({
      from: "Bookings <bookings@yourdomain.com>",
      to: process.env.NOTIFY_EMAIL,
      subject: `New booking: ${b.booking.clientName} — ${when}`,
      text: `${b.booking.clientName} (${b.booking.clientPhone}) booked ${b.service.name} on ${when}.`,
    });
  }
}
