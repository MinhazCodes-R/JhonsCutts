import { NextRequest, NextResponse } from "next/server";
import { getServiceById, getSlotsForDate } from "@/lib/schedule";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const startStr = searchParams.get("start"); // YYYY-MM-DD (week start, treated as wall-clock)
  const serviceId = searchParams.get("serviceId");

  if (!startStr || !serviceId) {
    return NextResponse.json({ error: "start and serviceId required" }, { status: 400 });
  }
  const service = await getServiceById(serviceId);
  if (!service) return NextResponse.json({ error: "unknown service" }, { status: 404 });

  const [y, m, d] = startStr.split("-").map(Number);

  const days = await Promise.all(
    Array.from({ length: 7 }, async (_, i) => {
      const date = new Date(Date.UTC(y, m - 1, d + i, 12, 0, 0));
      const slots = await getSlotsForDate(date, service.durationMin);
      const iso = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
      return { date: iso, slots };
    }),
  );

  return NextResponse.json({ days, serviceDurationMin: service.durationMin });
}
