import { db } from "@/db/client";
import { services } from "@/db/schema";
import { eq } from "drizzle-orm";
import BookingFlow from "@/components/BookingFlow";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const serviceList = await db.select().from(services).where(eq(services.active, true));

  return (
    <main className="mx-auto max-w-3xl px-4 pb-32 pt-6">
      <header className="mb-5">
        <h1 className="text-2xl font-medium">Book with Marcus</h1>
        <p className="text-sm text-neutral-400">Fades · Beards · Lineups</p>
      </header>

      <BookingFlow services={serviceList} />
    </main>
  );
}
