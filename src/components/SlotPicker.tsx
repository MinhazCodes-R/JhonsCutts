"use client";

import { useEffect, useMemo, useState } from "react";

type RawSlot = { startIso: string; label: string; available: boolean };
type Day = { date: string; slots: RawSlot[] };

export type SelectedSlot = { startIso: string; label: string };

type Props = {
  serviceId: string;
  selected: SelectedSlot | null;
  onSelect: (slot: SelectedSlot) => void;
  currentBookingIso?: string;
};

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

function fmtMonthLabel(d: Date): string {
  return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

function bucketOf(date: Date): "morning" | "afternoon" | "evening" {
  const h = date.getHours();
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}

function isHalfHour(iso: string): boolean {
  const m = new Date(iso).getMinutes();
  return m === 0 || m === 30;
}

export default function SlotPicker({ serviceId, selected, onSelect, currentBookingIso }: Props) {
  const [weekStart, setWeekStart] = useState<Date | null>(() =>
    currentBookingIso ? mondayOf(new Date(currentBookingIso)) : null,
  );
  const [selectedDate, setSelectedDate] = useState<string | null>(() =>
    currentBookingIso ? fmtDateKey(new Date(currentBookingIso)) : null,
  );
  const [days, setDays] = useState<Day[] | null>(null);
  const [loading, setLoading] = useState(true);

  // Resolve initial week + day in booking mode by hitting /next.
  // (Reschedule mode already seeded both from currentBookingIso above.)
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
        setSelectedDate(fmtDateKey(anchor));
      })
      .catch(() => {
        if (cancelled) return;
        const now = new Date();
        setWeekStart(mondayOf(now));
        setSelectedDate(fmtDateKey(now));
      });
    return () => {
      cancelled = true;
    };
  }, [serviceId, currentBookingIso]);

  useEffect(() => {
    if (!weekStart) return;
    setLoading(true);
    fetch(`/api/slots/week?start=${fmtDateKey(weekStart)}&serviceId=${serviceId}`)
      .then((r) => r.json())
      .then((data: { days: Day[] }) => {
        setDays(data.days);
        // If no day selected (week shift), auto-pick first day with availability.
        if (!selectedDate || !data.days.find((d) => d.date === selectedDate)) {
          const firstAvail = data.days.find((d) =>
            d.slots.some((s) => s.available && isHalfHour(s.startIso)),
          );
          setSelectedDate(firstAvail ? firstAvail.date : (data.days[0]?.date ?? null));
        }
      })
      .finally(() => setLoading(false));
    // selectedDate intentionally excluded; we only react to week or service changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serviceId, weekStart]);

  const weekDays = useMemo(() => {
    if (!weekStart) return [];
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(d.getDate() + i);
      return { key: fmtDateKey(d), date: d };
    });
  }, [weekStart]);

  const buckets = useMemo(() => {
    if (!selectedDate || !days) return null;
    const day = days.find((d) => d.date === selectedDate);
    const closed = !day || day.slots.length === 0;
    const result = {
      morning: [] as RawSlot[],
      afternoon: [] as RawSlot[],
      evening: [] as RawSlot[],
      closed,
    };
    if (closed) return result;
    for (const s of day!.slots) {
      if (s.startIso !== currentBookingIso && !isHalfHour(s.startIso)) continue;
      result[bucketOf(new Date(s.startIso))].push(s);
    }
    return result;
  }, [selectedDate, days, currentBookingIso]);

  const todayKey = fmtDateKey(new Date());

  function shiftWeek(n: number) {
    if (!weekStart) return;
    const d = new Date(weekStart);
    d.setDate(d.getDate() + n * 7);
    setWeekStart(d);
    setSelectedDate(null);
  }

  function jumpToday() {
    const t = new Date();
    setWeekStart(mondayOf(t));
    setSelectedDate(fmtDateKey(t));
  }

  if (!weekStart) {
    return (
      <div className="mt-6 rounded-xl border border-border bg-card py-12 text-center text-sm text-fg-muted">
        Finding the next available time…
      </div>
    );
  }

  return (
    <div className="mt-6">
      <div className="mb-3 flex items-center justify-between">
        <div className="text-sm font-medium text-fg">{fmtMonthLabel(weekStart)}</div>
        <div className="flex items-center gap-1">
          <button
            onClick={jumpToday}
            className="rounded-lg border border-border px-3 py-1 text-xs text-fg-muted transition-all hover:bg-secondary-bg hover:text-fg active:scale-95 active:bg-muted"
          >
            Today
          </button>
          <button
            onClick={() => shiftWeek(-1)}
            aria-label="Previous week"
            className="h-7 w-7 rounded-lg text-fg-muted transition-all hover:bg-secondary-bg hover:text-fg active:scale-95 active:bg-muted"
          >
            ‹
          </button>
          <button
            onClick={() => shiftWeek(1)}
            aria-label="Next week"
            className="h-7 w-7 rounded-lg text-fg-muted transition-all hover:bg-secondary-bg hover:text-fg active:scale-95 active:bg-muted"
          >
            ›
          </button>
        </div>
      </div>

      <div className="-mx-5 overflow-x-auto px-5 pb-1">
        <div className="flex min-w-min gap-2">
          {weekDays.map(({ key, date }) => {
            const day = days?.find((d) => d.date === key);
            const count = day
              ? day.slots.filter((s) => s.available && isHalfHour(s.startIso)).length
              : 0;
            const closed = day && day.slots.length === 0;
            const isToday = key === todayKey;
            const isSelected = key === selectedDate;
            const isCurrent =
              !!currentBookingIso && fmtDateKey(new Date(currentBookingIso)) === key;
            return (
              <button
                key={key}
                disabled={!!closed}
                onClick={() => setSelectedDate(key)}
                className={`flex w-[68px] shrink-0 flex-col items-center rounded-xl px-2 py-3 transition-all active:scale-95 ${
                  isSelected
                    ? "border-2 border-accent bg-[color-mix(in_oklab,var(--accent)_22%,var(--card))] shadow-[0_4px_12px_-4px_color-mix(in_oklab,var(--accent)_45%,transparent)]"
                    : closed
                      ? "cursor-not-allowed border-2 border-border bg-muted/40 text-fg-muted opacity-50"
                      : "border-2 border-border bg-card hover:bg-secondary-bg active:bg-secondary-bg"
                }`}
              >
                <span
                  className={`text-[10px] uppercase tracking-wider ${
                    isSelected ? "text-accent" : "text-fg-muted"
                  }`}
                >
                  {date.toLocaleDateString("en-US", { weekday: "short" })}
                </span>
                <span
                  className={`mt-0.5 text-lg font-bold tabular-nums ${
                    isSelected ? "text-accent" : "text-fg"
                  }`}
                >
                  {date.getDate()}
                </span>
                <span className="mt-1 flex h-2 items-center justify-center">
                  {closed ? (
                    <span className="text-[9px] text-fg-muted">—</span>
                  ) : isToday ? (
                    <span className="pulse-dot" />
                  ) : count > 0 ? (
                    <span
                      className={`text-[9px] tabular-nums ${
                        isSelected ? "text-accent" : "text-fg-muted"
                      }`}
                    >
                      {count}
                    </span>
                  ) : null}
                </span>
                {isCurrent && (
                  <span className="mt-0.5 text-[9px] uppercase tracking-wider text-accent-2">
                    now
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5">
        {loading && !days && (
          <div className="py-10 text-center text-sm text-fg-muted">Loading…</div>
        )}
        {buckets?.closed && (
          <div className="rounded-xl border border-border bg-card py-10 text-center text-sm text-fg-muted">
            Closed this day.
          </div>
        )}
        {buckets && !buckets.closed && (
          <div className="space-y-5">
            <Bucket
              title="Morning"
              slots={buckets.morning}
              selected={selected}
              onSelect={onSelect}
              currentBookingIso={currentBookingIso}
            />
            <Bucket
              title="Afternoon"
              slots={buckets.afternoon}
              selected={selected}
              onSelect={onSelect}
              currentBookingIso={currentBookingIso}
            />
            <Bucket
              title="Evening"
              slots={buckets.evening}
              selected={selected}
              onSelect={onSelect}
              currentBookingIso={currentBookingIso}
            />
            {buckets.morning.length + buckets.afternoon.length + buckets.evening.length === 0 && (
              <div className="rounded-xl border border-border bg-card py-10 text-center text-sm text-fg-muted">
                No slots left here — try another day.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Bucket({
  title,
  slots,
  selected,
  onSelect,
  currentBookingIso,
}: {
  title: string;
  slots: RawSlot[];
  selected: SelectedSlot | null;
  onSelect: (s: SelectedSlot) => void;
  currentBookingIso?: string;
}) {
  if (slots.length === 0) return null;
  return (
    <div>
      <h3 className="mb-2 text-[11px] font-medium uppercase tracking-[0.08em] text-fg-muted">
        {title}
      </h3>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {slots.map((s) => {
          const isSelected = selected?.startIso === s.startIso;
          const isCurrent = currentBookingIso === s.startIso;
          const disabled = !s.available && !isCurrent;
          return (
            <button
              key={s.startIso}
              disabled={disabled}
              onClick={() => onSelect({ startIso: s.startIso, label: s.label })}
              className={`rounded-xl px-2 py-3 text-sm font-medium tabular-nums transition-all active:scale-95 ${
                isSelected
                  ? "border-2 border-accent bg-accent text-accent-on shadow-[0_4px_12px_-4px_color-mix(in_oklab,var(--accent)_55%,transparent)]"
                  : isCurrent
                    ? "border-2 border-accent-2 bg-[color-mix(in_oklab,var(--accent-2)_18%,var(--card))] text-accent-2"
                    : disabled
                      ? "cursor-not-allowed border-2 border-border bg-muted/30 text-fg-muted line-through"
                      : "border-2 border-border bg-card text-fg hover:border-ring hover:bg-secondary-bg active:bg-secondary-bg"
              }`}
            >
              {s.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
