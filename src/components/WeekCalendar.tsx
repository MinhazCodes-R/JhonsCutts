"use client";

import { useEffect, useMemo, useState } from "react";

type RawSlot = { startIso: string; label: string; available: boolean };
type Day = { date: string; slots: RawSlot[] };
type ApiResp = { days: Day[]; serviceDurationMin: number };

const HOUR_PX = 64;
const FIRST_HOUR = 9;
const LAST_HOUR = 20;
const HOURS = LAST_HOUR - FIRST_HOUR;
const TOTAL_PX = HOURS * HOUR_PX;

function mondayOf(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  const dow = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - dow);
  return x;
}

function fmtDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function fmtMonthRange(start: Date, end: Date): string {
  const sm = start.toLocaleDateString("en-US", { month: "short" });
  const em = end.toLocaleDateString("en-US", { month: "short" });
  if (start.getFullYear() !== end.getFullYear())
    return `${sm} ${start.getFullYear()} – ${em} ${end.getFullYear()}`;
  if (sm === em) return `${sm} ${start.getFullYear()}`;
  return `${sm} – ${em} ${start.getFullYear()}`;
}

export type WeekCalendarProps = {
  serviceId: string;
  selectedIso: string | null;
  onSelect: (iso: string) => void;
  currentBookingIso?: string;
};

export default function WeekCalendar({
  serviceId,
  selectedIso,
  onSelect,
  currentBookingIso,
}: WeekCalendarProps) {
  const [weekStart, setWeekStart] = useState<Date | null>(() =>
    currentBookingIso ? mondayOf(new Date(currentBookingIso)) : null,
  );
  const [days, setDays] = useState<Day[] | null>(null);
  const [loading, setLoading] = useState(true);

  // Booking mode: ask the server for the next available slot and snap to its week.
  // (Reschedule mode already seeded weekStart from currentBookingIso above.)
  useEffect(() => {
    if (currentBookingIso) return;
    let cancelled = false;
    setLoading(true);
    fetch(`/api/slots/next?serviceId=${serviceId}`)
      .then((r) => r.json())
      .then((data: { startIso: string | null }) => {
        if (cancelled) return;
        const anchor = data.startIso ? new Date(data.startIso) : new Date();
        setWeekStart(mondayOf(anchor));
      })
      .catch(() => {
        if (!cancelled) setWeekStart(mondayOf(new Date()));
      });
    return () => {
      cancelled = true;
    };
  }, [serviceId, currentBookingIso]);

  const weekEnd = useMemo(() => {
    if (!weekStart) return null;
    const d = new Date(weekStart);
    d.setDate(d.getDate() + 6);
    return d;
  }, [weekStart]);

  useEffect(() => {
    if (!weekStart) return;
    setLoading(true);
    const start = fmtDateKey(weekStart);
    fetch(`/api/slots/week?start=${start}&serviceId=${serviceId}`)
      .then((r) => r.json())
      .then((data: ApiResp) => setDays(data.days))
      .finally(() => setLoading(false));
  }, [serviceId, weekStart]);

  const weekDays = useMemo(() => {
    if (!weekStart) return [];
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(d.getDate() + i);
      return { key: fmtDateKey(d), date: d };
    });
  }, [weekStart]);

  const slotsByDay = useMemo(() => {
    const m = new Map<string, RawSlot[]>();
    if (!days) return m;
    for (const day of days) {
      m.set(
        day.date,
        day.slots.filter((s) => {
          if (s.startIso === currentBookingIso) return true;
          const d = new Date(s.startIso);
          return d.getMinutes() === 0 || d.getMinutes() === 30;
        }),
      );
    }
    return m;
  }, [days, currentBookingIso]);

  const todayKey = fmtDateKey(new Date());
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const nowTop = ((nowMin - FIRST_HOUR * 60) / 60) * HOUR_PX;

  function shiftWeek(n: number) {
    if (!weekStart) return;
    const d = new Date(weekStart);
    d.setDate(d.getDate() + n * 7);
    setWeekStart(d);
  }

  if (!weekStart || !weekEnd) {
    return (
      <div className="rounded-xl border border-neutral-800 bg-neutral-950 py-16 text-center text-sm text-neutral-500">
        Finding the next available time…
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-neutral-800 bg-neutral-950">
      <div className="flex items-center justify-between border-b border-neutral-800 px-3 py-3">
        <div className="text-sm font-medium text-neutral-100">
          {fmtMonthRange(weekStart, weekEnd)}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setWeekStart(mondayOf(new Date()))}
            className="rounded-md border border-neutral-700 px-3 py-1 text-xs text-neutral-300 active:bg-neutral-800"
          >
            Today
          </button>
          <button
            onClick={() => shiftWeek(-1)}
            aria-label="Previous week"
            className="h-7 w-7 rounded-md text-base text-neutral-400 active:bg-neutral-800"
          >
            ‹
          </button>
          <button
            onClick={() => shiftWeek(1)}
            aria-label="Next week"
            className="h-7 w-7 rounded-md text-base text-neutral-400 active:bg-neutral-800"
          >
            ›
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[640px]">
          <div
            className="grid border-b border-neutral-800"
            style={{ gridTemplateColumns: "56px repeat(7, 1fr)" }}
          >
            <div />
            {weekDays.map(({ key, date }) => {
              const isToday = key === todayKey;
              return (
                <div key={key} className="px-1 py-2 text-center">
                  <div className="text-[10px] uppercase tracking-wider text-neutral-500">
                    {date.toLocaleDateString("en-US", { weekday: "short" })}
                  </div>
                  <div
                    className={`mx-auto mt-1 flex h-7 w-7 items-center justify-center rounded-full text-sm font-medium ${
                      isToday ? "bg-[#8ab4f8] text-black" : "text-neutral-200"
                    }`}
                  >
                    {date.getDate()}
                  </div>
                </div>
              );
            })}
          </div>

          <div
            className="grid"
            style={{ gridTemplateColumns: "56px repeat(7, 1fr)", height: TOTAL_PX }}
          >
            <div className="relative">
              {Array.from({ length: HOURS }, (_, i) => {
                const hour = FIRST_HOUR + i;
                return (
                  <div
                    key={hour}
                    className="absolute right-2 -translate-y-1/2 text-[10px] text-neutral-500"
                    style={{ top: i * HOUR_PX }}
                  >
                    {hour % 12 || 12} {hour < 12 ? "AM" : "PM"}
                  </div>
                );
              })}
            </div>

            {weekDays.map(({ key }) => {
              const slots = slotsByDay.get(key) ?? [];
              const closed = days?.find((d) => d.date === key)?.slots.length === 0;
              return (
                <div key={key} className="relative border-l border-neutral-900">
                  {Array.from({ length: HOURS }, (_, i) => (
                    <div
                      key={`h-${i}`}
                      className="absolute inset-x-0 border-t border-neutral-900"
                      style={{ top: i * HOUR_PX }}
                    />
                  ))}
                  {Array.from({ length: HOURS }, (_, i) => (
                    <div
                      key={`hh-${i}`}
                      className="absolute inset-x-0 border-t border-dashed border-neutral-900/60"
                      style={{ top: i * HOUR_PX + HOUR_PX / 2 }}
                    />
                  ))}

                  {closed && (
                    <div className="absolute inset-0 flex items-start justify-center bg-neutral-900/40 pt-2 text-[10px] uppercase tracking-wider text-neutral-600">
                      Closed
                    </div>
                  )}

                  {!closed &&
                    slots.map((slot) => {
                      const d = new Date(slot.startIso);
                      const min = d.getHours() * 60 + d.getMinutes();
                      if (min < FIRST_HOUR * 60 || min >= LAST_HOUR * 60) return null;
                      const top = ((min - FIRST_HOUR * 60) / 60) * HOUR_PX;
                      const height = HOUR_PX / 2 - 2;
                      const isSelected = selectedIso === slot.startIso;
                      const isCurrent = currentBookingIso === slot.startIso;
                      const label = d.toLocaleTimeString("en-US", {
                        hour: "numeric",
                        minute: "2-digit",
                      });
                      return (
                        <button
                          key={slot.startIso}
                          type="button"
                          disabled={!slot.available && !isCurrent}
                          onClick={() => slot.available && onSelect(slot.startIso)}
                          className={`absolute left-1 right-1 overflow-hidden rounded px-1 pt-0.5 text-left text-[10px] leading-tight transition ${
                            isCurrent
                              ? "bg-orange-500/25 text-orange-200 ring-1 ring-orange-400"
                              : isSelected
                                ? "bg-[#8ab4f8] text-black ring-1 ring-[#8ab4f8]"
                                : slot.available
                                  ? "border border-[#8ab4f8]/40 bg-[#8ab4f8]/10 text-[#8ab4f8] active:bg-[#8ab4f8]/20"
                                  : "bg-neutral-800/60 text-neutral-600"
                          }`}
                          style={{ top, height }}
                          title={label}
                        >
                          {slot.available || isCurrent ? label : ""}
                        </button>
                      );
                    })}

                  {key === todayKey && nowMin >= FIRST_HOUR * 60 && nowMin <= LAST_HOUR * 60 && (
                    <div
                      className="pointer-events-none absolute z-20 flex items-center"
                      style={{ top: nowTop, left: -4, right: 0 }}
                    >
                      <div className="h-2 w-2 rounded-full bg-[#ea4335]" />
                      <div className="h-px flex-1 bg-[#ea4335]" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {loading && (
            <div className="border-t border-neutral-800 py-2 text-center text-xs text-neutral-500">
              Loading…
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
