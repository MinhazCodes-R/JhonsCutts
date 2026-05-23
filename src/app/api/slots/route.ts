import { NextRequest, NextResponse } from "next/server";
import { getServiceById, getSlotsForDate } from "@/lib/schedule";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const dateStr = searchParams.get("date"); // YYYY-MM-DD
  const serviceId = searchParams.get("serviceId");

  if (!dateStr || !serviceId) {
    return NextResponse.json({ error: "date and serviceId required" }, { status: 400 });
  }
  const service = await getServiceById(serviceId);
  if (!service) return NextResponse.json({ error: "unknown service" }, { status: 404 });

  // Interpret the date in barber's TZ: treat YYYY-MM-DD as a wall-clock day
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0)); // noon UTC, safe anchor

  const slots = await getSlotsForDate(date, service.durationMin);
  return NextResponse.json({ slots });
}
