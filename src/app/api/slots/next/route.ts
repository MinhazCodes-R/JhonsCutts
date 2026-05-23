import { NextRequest, NextResponse } from "next/server";
import { getServiceById, getSlotsForDate } from "@/lib/schedule";

const MAX_DAYS = 56; // ~8 weeks; cap so a fully-booked schedule doesn't hang the request

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const serviceId = searchParams.get("serviceId");
  if (!serviceId) {
    return NextResponse.json({ error: "serviceId required" }, { status: 400 });
  }
  const service = await getServiceById(serviceId);
  if (!service) return NextResponse.json({ error: "unknown service" }, { status: 404 });

  const today = new Date();
  for (let i = 0; i < MAX_DAYS; i++) {
    const d = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + i, 12, 0, 0),
    );
    const slots = await getSlotsForDate(d, service.durationMin);
    const first = slots.find((s) => s.available);
    if (first) return NextResponse.json({ startIso: first.startIso });
  }
  return NextResponse.json({ startIso: null });
}
