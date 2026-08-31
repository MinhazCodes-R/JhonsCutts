import { db } from "@/db/client";
import { services } from "@/db/schema";
import { eq } from "drizzle-orm";
import BookingFlow from "@/components/BookingFlow";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const serviceList = await db.select().from(services).where(eq(services.active, true));
  return <BookingFlow services={serviceList} />;
}
