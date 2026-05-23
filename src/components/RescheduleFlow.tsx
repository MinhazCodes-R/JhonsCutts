"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { rescheduleBooking } from "@/app/actions/manage";
import WeekCalendar from "@/components/WeekCalendar";

export default function RescheduleFlow({
  token,
  serviceId,
  currentStartIso,
}: {
  token: string;
  serviceId: string;
  currentStartIso: string;
}) {
  const router = useRouter();
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function submit() {
    if (!selectedSlot) return;
    setError(null);
    startTransition(async () => {
      try {
        await rescheduleBooking({ token, startIso: selectedSlot });
      } catch (e: any) {
        if (e?.digest?.startsWith?.("NEXT_REDIRECT")) throw e;
        setError(e?.message ?? "Could not reschedule");
      }
    });
  }

  return (
    <div className="space-y-4">
      <button
        onClick={() => router.push(`/manage/${token}`)}
        className="text-sm text-neutral-400 active:text-neutral-200"
      >
        ← Back
      </button>

      <div className="flex items-center gap-3 rounded-lg border border-neutral-800 bg-neutral-900 p-3 text-xs">
        <span className="h-2 w-2 shrink-0 rounded-full bg-orange-400" />
        <span className="text-neutral-300">
          Your current slot is highlighted in orange. Tap any blue slot to move there.
        </span>
      </div>

      <WeekCalendar
        serviceId={serviceId}
        selectedIso={selectedSlot}
        onSelect={setSelectedSlot}
        currentBookingIso={currentStartIso}
      />

      {error && (
        <div className="rounded-lg border border-red-900 bg-red-950/40 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="fixed inset-x-0 bottom-0 border-t border-neutral-900 bg-neutral-950/95 p-4 backdrop-blur">
        <div className="mx-auto max-w-3xl">
          <button
            disabled={!selectedSlot || isPending}
            onClick={submit}
            className="w-full rounded-lg bg-[#8ab4f8] py-4 text-sm font-medium text-black transition disabled:opacity-40"
          >
            {isPending ? "Saving…" : selectedSlot ? "Confirm new time" : "Pick a new time"}
          </button>
          <p className="mt-2 text-center text-[11px] text-neutral-500">
            No additional charge — same service, new time.
          </p>
        </div>
      </div>
    </div>
  );
}
