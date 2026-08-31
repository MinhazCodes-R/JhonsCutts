import { Suspense } from "react";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { bookings, services } from "@/db/schema";
import { signToken } from "@/lib/manage-token";
import MyBookingsClient from "@/components/MyBookingsClient";

export const dynamic = "force-dynamic";

const TZ = process.env.BARBER_TIMEZONE || "America/Toronto";

function formatWhen(d: Date) {
  return d.toLocaleString("en-US", {
    timeZone: TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default async function MyBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const { email: rawEmail } = await searchParams;
  const email = rawEmail?.trim().toLowerCase() ?? "";

  const rows = email
    ? await db
        .select({ booking: bookings, service: services })
        .from(bookings)
        .innerJoin(services, eq(services.id, bookings.serviceId))
        .where(eq(bookings.clientEmail, email))
        .orderBy(desc(bookings.startAt))
    : [];

  const upcoming = rows.filter(
    ({ booking }) => booking.startAt.getTime() > Date.now() && booking.status === "confirmed",
  );
  const past = rows.filter(
    ({ booking }) => !(booking.startAt.getTime() > Date.now() && booking.status === "confirmed"),
  );

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="aurora" />

      <div className="mx-auto max-w-md px-5 pt-12 pb-24">
        <Link
          href="/"
          className="text-sm text-fg-muted transition-colors hover:text-fg"
        >
          ← Home
        </Link>

        <h1 className="mt-4 text-3xl font-medium tracking-tight">My bookings</h1>
        <p className="mt-1 text-sm text-fg-muted">
          Enter the email you used when booking.
        </p>

        <form method="GET" className="mt-5 flex flex-col gap-3">
          <label className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-fg-muted">
                Email
              </span>
              <Suspense fallback={null}>
                <MyBookingsClient />
              </Suspense>
            </div>
            <input
              name="email"
              type="email"
              defaultValue={rawEmail ?? ""}
              placeholder="you@email.com"
              className="rounded-xl border-2 border-border bg-input-bg px-4 py-3.5 text-base outline-none transition-colors focus:border-accent"
            />
          </label>
          <button
            type="submit"
            className="btn-primary w-full rounded-xl py-4 text-base font-medium"
          >
            Find my bookings
          </button>
        </form>

        {email && rows.length === 0 && (
          <div className="mt-8 rounded-xl border-2 border-border bg-card py-10 text-center text-sm text-fg-muted">
            No bookings found for that email.
          </div>
        )}

        {upcoming.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.08em] text-fg-muted">
              Upcoming
            </h2>
            <div className="space-y-3">
              {upcoming.map(({ booking, service }) => (
                <BookingCard key={booking.id} booking={booking} service={service} />
              ))}
            </div>
          </section>
        )}

        {past.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.08em] text-fg-muted">
              Past & inactive
            </h2>
            <div className="space-y-3">
              {past.map(({ booking, service }) => (
                <BookingCard key={booking.id} booking={booking} service={service} />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function BookingCard({
  booking,
  service,
}: {
  booking: typeof bookings.$inferSelect;
  service: typeof services.$inferSelect;
}) {
  const inFuture = booking.startAt.getTime() > Date.now();
  const active = booking.status === "confirmed" && inFuture;
  const token = signToken(booking.id);

  return (
    <div className="flex overflow-hidden rounded-xl border-2 border-border bg-card">
      <div
        className={`w-1.5 ${
          active
            ? "bg-accent"
            : booking.status === "cancelled" || booking.status === "expired"
              ? "bg-muted"
              : "bg-accent-2"
        }`}
      />
      <div className="flex-1 p-4">
        <div className="text-base font-medium text-fg">{service.name}</div>
        <div className="mt-1 text-sm text-fg-muted">{formatWhen(booking.startAt)}</div>
        <div className="mt-1 text-xs text-fg-muted">
          {service.durationMin} min · ${(service.priceCents / 100).toFixed(0)}
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <StatusBadge status={booking.status} inFuture={inFuture} />
          {active && (
            <Link
              href={`/manage/${token}`}
              className="rounded-lg border-2 border-border px-3 py-1 text-xs text-fg transition-all hover:bg-secondary-bg active:scale-95 active:bg-muted"
            >
              Manage
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status, inFuture }: { status: string; inFuture: boolean }) {
  const label =
    status === "confirmed" && !inFuture ? "Past" : status[0].toUpperCase() + status.slice(1);
  const tone =
    status === "confirmed" && inFuture
      ? "border-accent bg-[color-mix(in_oklab,var(--accent)_15%,var(--card))] text-accent"
      : status === "cancelled" || status === "expired"
        ? "border-border bg-secondary-bg text-fg-muted"
        : "border-border bg-secondary-bg text-fg";
  return (
    <span
      className={`inline-block rounded-full border-2 px-2 py-0.5 text-xs font-medium ${tone}`}
    >
      {label}
    </span>
  );
}
