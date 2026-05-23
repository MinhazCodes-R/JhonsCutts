// Seeds a confirmed booking + prints its /manage/[token] URL.
// Useful for exercising the manage UI without going through Stripe.
import { db } from "@/db/client";
import { bookings, services } from "@/db/schema";
import { signToken } from "@/lib/manage-token";
import { addDays, addMinutes, setHours, setMinutes, setSeconds, setMilliseconds } from "date-fns";
import { eq } from "drizzle-orm";

async function main() {
  const [service] = await db.select().from(services).where(eq(services.name, "Haircut")).limit(1);
  if (!service) throw new Error("Seed services first: pnpm tsx scripts/seed.ts");

  // 3 days from now at 14:00 local-ish (UTC for the trial; TZ math handled elsewhere)
  let start = addDays(new Date(), 3);
  start = setMilliseconds(setSeconds(setMinutes(setHours(start, 14), 0), 0), 0);
  const end = addMinutes(start, service.durationMin);

  // Idempotent: clear any prior dev row at this exact start.
  await db.delete(bookings).where(eq(bookings.startAt, start));

  const [row] = await db
    .insert(bookings)
    .values({
      serviceId: service.id,
      startAt: start,
      endAt: end,
      clientName: "Dev User",
      clientPhone: "555-0100",
      clientEmail: "dev@example.com",
      status: "confirmed",
      confirmedAt: new Date(),
      amountPaidCents: service.priceCents,
    })
    .returning({ id: bookings.id });

  const token = signToken(row.id);
  const url = `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/manage/${token}`;
  console.log("\nSeeded confirmed booking:");
  console.log(`  id:    ${row.id}`);
  console.log(`  when:  ${start.toISOString()}`);
  console.log(`  url:   ${url}\n`);
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
