import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db/client";
import { bookings } from "@/db/schema";
import { and, eq, lt } from "drizzle-orm";

// Vercel Cron hits this; protected by a shared secret in the header.
export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const result = await db
    .update(bookings)
    .set({ status: "expired" })
    .where(and(eq(bookings.status, "pending"), lt(bookings.holdExpiresAt!, new Date())))
    .returning({ id: bookings.id });

  return NextResponse.json({ expired: result.length });
}
