import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { bookings, services } from "@/db/schema";
import { verifyToken } from "@/lib/manage-token";
import { cancelBooking } from "@/app/actions/manage";

export const dynamic = "force-dynamic";

const TZ = process.env.BARBER_TIMEZONE || "America/Toronto";
const DEFAULT_CUTOFF_HOURS = 24;

function formatWhen(d: Date) {
  return d.toLocaleString("en-CA", {
    timeZone: TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default async function ManagePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ rescheduled?: string; cancelled?: string }>;
}) {
  const { token } = await params;
  const { rescheduled, cancelled } = await searchParams;

  const bookingId = verifyToken(token);
  if (!bookingId) return <Shell title="Invalid link" body="This link is invalid or has expired." />;

  const [row] = await db
    .select({ booking: bookings, service: services })
    .from(bookings)
    .innerJoin(services, eq(services.id, bookings.serviceId))
    .where(eq(bookings.id, bookingId))
    .limit(1);
  if (!row) return <Shell title="Booking not found" body="We couldn't find that booking." />;

  const { booking, service } = row;
  const now = Date.now();
  const hoursUntil = (booking.startAt.getTime() - now) / 3_600_000;
  const cutoff = Number(process.env.CANCEL_CUTOFF_HOURS ?? DEFAULT_CUTOFF_HOURS);
  const inFuture = booking.startAt.getTime() > now;
  const active = booking.status === "confirmed" && inFuture;
  const canChange = active && hoursUntil >= cutoff;

  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="mb-1 text-2xl font-medium">Your booking</h1>
      <p className="mb-6 text-sm text-neutral-400">Manage your appointment with Marcus</p>

      {rescheduled && (
        <div className="mb-4 rounded-lg border border-green-900 bg-green-950/40 p-3 text-sm text-green-300">
          Time updated.
        </div>
      )}
      {cancelled && (
        <div className="mb-4 rounded-lg border border-green-900 bg-green-950/40 p-3 text-sm text-green-300">
          Cancelled.{cancelled === "refunded" ? " A refund is on its way." : ""}
        </div>
      )}

      <div className="flex overflow-hidden rounded-lg border border-neutral-800 bg-neutral-900">
        <div
          className={`w-1.5 ${
            booking.status === "confirmed" && inFuture
              ? "bg-[#8ab4f8]"
              : booking.status === "cancelled"
                ? "bg-neutral-700"
                : "bg-neutral-600"
          }`}
        />
        <div className="flex-1 p-4">
          <div className="text-lg font-medium text-neutral-100">{service.name}</div>
          <div className="mt-1 flex items-center gap-2 text-sm text-neutral-300">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-4 w-4 text-neutral-500"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" strokeLinecap="round" />
            </svg>
            {formatWhen(booking.startAt)}
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs text-neutral-500">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-3.5 w-3.5"
            >
              <path d="M12 2v6m0 8v6M2 12h6m8 0h6" strokeLinecap="round" />
            </svg>
            {service.durationMin} min · ${(service.priceCents / 100).toFixed(0)}
          </div>
          <div className="mt-3">
            <StatusBadge status={booking.status} inFuture={inFuture} />
          </div>
        </div>
      </div>

      {active ? (
        <div className="mt-6 space-y-3">
          {canChange ? (
            <Link
              href={`/manage/${token}/reschedule`}
              className="block w-full rounded-lg bg-[#8ab4f8] py-4 text-center text-sm font-medium text-black active:opacity-80"
            >
              Change time
            </Link>
          ) : (
            <p className="text-xs text-neutral-500">
              Changes must be made at least {cutoff}h in advance.
            </p>
          )}
          <form action={cancelBooking.bind(null, token)}>
            <button
              type="submit"
              className="w-full rounded-lg border border-red-900 bg-red-950/40 py-4 text-sm font-medium text-red-300 active:bg-red-950"
            >
              Cancel booking
            </button>
            <p className="mt-2 text-center text-[11px] text-neutral-500">
              {canChange
                ? "Cancellations now receive a full refund."
                : `No refund within ${cutoff}h of your appointment.`}
            </p>
          </form>
        </div>
      ) : (
        <div className="mt-6">
          <Link
            href="/"
            className="block w-full rounded-lg border border-neutral-800 py-4 text-center text-sm"
          >
            Book another
          </Link>
        </div>
      )}

      <div className="mt-6 text-center">
        <Link
          href="/my-bookings"
          className="text-xs text-neutral-500 underline-offset-4 hover:text-neutral-300 hover:underline"
        >
          See all my bookings
        </Link>
      </div>
    </main>
  );
}

function StatusBadge({ status, inFuture }: { status: string; inFuture: boolean }) {
  const label =
    status === "confirmed" && !inFuture
      ? "Past"
      : status[0].toUpperCase() + status.slice(1);
  const tone =
    status === "confirmed" && inFuture
      ? "border-[#8ab4f8]/40 bg-[#8ab4f8]/10 text-[#8ab4f8]"
      : status === "cancelled" || status === "expired"
        ? "border-neutral-800 bg-neutral-900 text-neutral-400"
        : "border-neutral-800 bg-neutral-900 text-neutral-300";
  return (
    <span className={`inline-block rounded-full border px-2 py-0.5 text-xs ${tone}`}>{label}</span>
  );
}

function Shell({ title, body }: { title: string; body: string }) {
  return (
    <main className="mx-auto max-w-md px-4 pt-16 text-center">
      <h1 className="text-xl font-medium">{title}</h1>
      <p className="mt-2 text-sm text-neutral-400">{body}</p>
      <Link
        href="/"
        className="mt-8 inline-block rounded-lg border border-neutral-800 px-4 py-2 text-sm"
      >
        Go to homepage
      </Link>
    </main>
  );
}
