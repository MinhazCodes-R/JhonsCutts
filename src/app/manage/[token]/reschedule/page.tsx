import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { bookings, services } from "@/db/schema";
import { verifyToken } from "@/lib/manage-token";
import RescheduleFlow from "@/components/RescheduleFlow";

export const dynamic = "force-dynamic";

const DEFAULT_CUTOFF_HOURS = 24;

export default async function ReschedulePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const bookingId = verifyToken(token);
  if (!bookingId) return <Shell title="Invalid link" />;

  const [row] = await db
    .select({ booking: bookings, service: services })
    .from(bookings)
    .innerJoin(services, eq(services.id, bookings.serviceId))
    .where(eq(bookings.id, bookingId))
    .limit(1);
  if (!row) return <Shell title="Booking not found" />;

  const { booking, service } = row;
  const hoursUntil = (booking.startAt.getTime() - Date.now()) / 3_600_000;
  const cutoff = Number(process.env.CANCEL_CUTOFF_HOURS ?? DEFAULT_CUTOFF_HOURS);

  if (booking.status !== "confirmed") {
    return <Shell title="Can't reschedule" body={`Booking is ${booking.status}.`} token={token} />;
  }
  if (hoursUntil < cutoff) {
    return (
      <Shell
        title="Too close to start"
        body={`Bookings can only be changed at least ${cutoff}h in advance.`}
        token={token}
      />
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pb-32 pt-6">
      <header className="mb-5">
        <h1 className="text-2xl font-medium">Pick a new time</h1>
        <p className="text-sm text-neutral-400">
          {service.name} · {service.durationMin} min
        </p>
      </header>
      <RescheduleFlow
        token={token}
        serviceId={service.id}
        currentStartIso={booking.startAt.toISOString()}
      />
    </main>
  );
}

function Shell({ title, body, token }: { title: string; body?: string; token?: string }) {
  return (
    <main className="mx-auto max-w-md px-4 pt-16 text-center">
      <h1 className="text-xl font-medium">{title}</h1>
      {body && <p className="mt-2 text-sm text-neutral-400">{body}</p>}
      <Link
        href={token ? `/manage/${token}` : "/"}
        className="mt-8 inline-block rounded-lg border border-neutral-800 px-4 py-2 text-sm"
      >
        {token ? "Back to booking" : "Go to homepage"}
      </Link>
    </main>
  );
}
