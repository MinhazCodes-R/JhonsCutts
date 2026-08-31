import { stripe } from "@/lib/stripe";
import { signToken } from "@/lib/manage-token";
import Link from "next/link";

export default async function SuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { session_id } = await searchParams;
  if (!session_id) {
    return <Fallback message="No session found" />;
  }

  const session = await stripe.checkout.sessions.retrieve(session_id);
  const paid = session.payment_status === "paid";
  const bookingId = session.metadata?.bookingId;
  const manageToken = bookingId ? signToken(bookingId) : null;

  return (
    <main className="mx-auto max-w-md px-4 pt-16 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-500/15">
        <span className="text-2xl text-green-400">✓</span>
      </div>
      <h1 className="text-xl font-medium">{paid ? "You're booked!" : "Processing…"}</h1>
      <p className="mt-1 text-sm text-neutral-400">
        {paid
          ? `Confirmation sent to ${session.customer_details?.email}`
          : "Hang tight — we'll email once it's confirmed"}
      </p>
      {paid && manageToken && (
        <Link
          href={`/manage/${manageToken}`}
          className="mt-8 inline-block rounded-lg border border-neutral-700 bg-neutral-900 px-4 py-2 text-sm"
        >
          Change or cancel
        </Link>
      )}
      <div className="mt-3 flex justify-center gap-2">
        <Link
          href="/my-bookings"
          className="inline-block rounded-lg border-2 border-border bg-card px-4 py-2 text-sm transition-all hover:bg-secondary-bg active:scale-95"
        >
          My bookings
        </Link>
        <Link
          href="/"
          className="inline-block rounded-lg border-2 border-border bg-card px-4 py-2 text-sm transition-all hover:bg-secondary-bg active:scale-95"
        >
          Book another
        </Link>
      </div>
    </main>
  );
}

function Fallback({ message }: { message: string }) {
  return (
    <main className="mx-auto max-w-md px-4 pt-16 text-center">
      <h1 className="text-xl font-medium">{message}</h1>
    </main>
  );
}
