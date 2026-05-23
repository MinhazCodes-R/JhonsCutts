"use client";

import { useState, useTransition } from "react";
import { createBookingAndCheckout } from "@/app/actions/book";
import type { Service } from "@/db/schema";
import WeekCalendar from "@/components/WeekCalendar";

export default function BookingFlow({ services }: { services: Service[] }) {
  const [step, setStep] = useState<1 | 2>(1);
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const service = services.find((s) => s.id === serviceId);

  function submitBooking() {
    if (!selectedSlot || !service) return;
    setError(null);
    startTransition(async () => {
      try {
        await createBookingAndCheckout({
          serviceId: service.id,
          startIso: selectedSlot,
          clientName: name,
          clientPhone: phone,
          clientEmail: email,
        });
      } catch (e: any) {
        if (e?.digest?.startsWith?.("NEXT_REDIRECT")) throw e;
        setError(e?.message ?? "Something went wrong");
      }
    });
  }

  if (step === 1) {
    return (
      <div className="space-y-4">
        <section>
          <h2 className="mb-2 text-xs uppercase tracking-wider text-neutral-500">Service</h2>
          <div className="grid grid-cols-3 gap-2">
            {services.map((s) => {
              const selected = s.id === serviceId;
              return (
                <button
                  key={s.id}
                  onClick={() => {
                    setServiceId(s.id);
                    setSelectedSlot(null);
                  }}
                  className={`rounded-lg border px-2 py-2 text-left transition ${
                    selected
                      ? "border-[#8ab4f8] bg-[#8ab4f8]/10"
                      : "border-neutral-800 bg-neutral-950 active:bg-neutral-900"
                  }`}
                >
                  <div className="text-xs font-medium">{s.name}</div>
                  <div className="mt-0.5 text-[10px] text-neutral-400">
                    {s.durationMin} min · ${(s.priceCents / 100).toFixed(0)}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {serviceId && (
          <WeekCalendar
            serviceId={serviceId}
            selectedIso={selectedSlot}
            onSelect={setSelectedSlot}
          />
        )}

        <div className="fixed inset-x-0 bottom-0 border-t border-neutral-900 bg-neutral-950/95 p-4 backdrop-blur">
          <div className="mx-auto max-w-3xl">
            <button
              disabled={!selectedSlot}
              onClick={() => setStep(2)}
              className="w-full rounded-lg bg-[#8ab4f8] py-4 text-sm font-medium text-black transition disabled:opacity-40"
            >
              {selectedSlot && service
                ? `Continue · $${(service.priceCents / 100).toFixed(0)}`
                : "Select a time to continue"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const slotLabel = selectedSlot
    ? new Date(selectedSlot).toLocaleString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "";

  return (
    <div className="space-y-4">
      <button
        onClick={() => setStep(1)}
        className="text-sm text-neutral-400 active:text-neutral-200"
      >
        ← Back
      </button>

      <EventCard
        title={service?.name ?? ""}
        subtitle={slotLabel}
        meta={service ? `${service.durationMin} min · $${(service.priceCents / 100).toFixed(0)}` : ""}
      />

      <div className="space-y-3">
        <Field label="Your name">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            className="w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-3 text-base outline-none focus:border-[#8ab4f8]"
          />
        </Field>
        <Field label="Phone">
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            className="w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-3 text-base outline-none focus:border-[#8ab4f8]"
          />
        </Field>
        <Field label="Email (for receipt)">
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            autoComplete="email"
            inputMode="email"
            className="w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-3 text-base outline-none focus:border-[#8ab4f8]"
          />
        </Field>
      </div>

      {error && (
        <div className="rounded-lg border border-red-900 bg-red-950/40 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="fixed inset-x-0 bottom-0 border-t border-neutral-900 bg-neutral-950/95 p-4 backdrop-blur">
        <div className="mx-auto max-w-3xl">
          <button
            disabled={isPending || !name || !phone || !email}
            onClick={submitBooking}
            className="w-full rounded-lg bg-[#8ab4f8] py-4 text-sm font-medium text-black transition disabled:opacity-40"
          >
            {isPending
              ? "Redirecting to payment…"
              : service
                ? `Pay $${(service.priceCents / 100).toFixed(0)} & book`
                : "Continue"}
          </button>
          <p className="mt-2 text-center text-[11px] text-neutral-500">
            Secured by Stripe · No charge until you confirm
          </p>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-neutral-400">{label}</span>
      {children}
    </label>
  );
}

function EventCard({
  title,
  subtitle,
  meta,
}: {
  title: string;
  subtitle: string;
  meta: string;
}) {
  return (
    <div className="flex overflow-hidden rounded-lg border border-neutral-800 bg-neutral-900">
      <div className="w-1 bg-[#8ab4f8]" />
      <div className="flex-1 p-3">
        <div className="text-xs uppercase tracking-wider text-neutral-500">Booking</div>
        <div className="mt-1 text-base font-medium text-neutral-100">{title}</div>
        <div className="mt-1 text-sm text-neutral-300">{subtitle}</div>
        {meta && <div className="mt-1 text-xs text-neutral-500">{meta}</div>}
      </div>
    </div>
  );
}
