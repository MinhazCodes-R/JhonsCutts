"use client";

import { useState, useTransition } from "react";
import { createBookingAndCheckout } from "@/app/actions/book";

/**
 * Drop-in replacement for src/components/BookingFlow.tsx
 *
 * Wires up the same 2-step flow (service+slot -> details+pay) as the
 * original, with the Sunset design system. Drop the prototype's
 * day-strip + time-bucket UI in place of <WeekCalendar/> when you're
 * ready — kept the existing component name here so the swap is minimal.
 */

type Service = { id: string; name: string; durationMin: number; priceCents: number };
type Slot    = { startIso: string; label: string };

export default function BookingFlow({
  services,
  initialSlot,
}: {
  services: Service[];
  initialSlot?: Slot | null;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [service, setService] = useState<Service | null>(services[0] ?? null);
  const [slot, setSlot] = useState<Slot | null>(initialSlot ?? null);
  const [name, setName]   = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [pending, startTransition] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  const canContinue = !!service && !!slot;
  const canPay = canContinue && name.trim() && /@/.test(email) && phone.replace(/\D/g, "").length >= 7;

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="aurora" />

      <div className="max-w-md mx-auto px-5 pt-16 pb-32">
        {/* Progress */}
        <div className="flex items-center gap-1.5 mb-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className={`flex-1 h-[3px] rounded-sm transition-colors ${
                i <= step ? "bg-accent" : "bg-border"
              }`}
            />
          ))}
        </div>

        <h1 className="text-3xl font-medium tracking-tight">
          {step === 1 ? "Pick a service" : "Confirm & pay"}
        </h1>

        {step === 1 && (
          <>
            {/* Services */}
            <div className="mt-5 flex flex-col gap-2">
              {services.map((s) => {
                const on = service?.id === s.id;
                return (
                  <button
                    key={s.id}
                    onClick={() => setService(s)}
                    className={`rounded-xl px-4 py-4 text-left transition-colors border ${
                      on
                        ? "border-accent bg-[color-mix(in_oklab,var(--accent)_12%,var(--card))]"
                        : "border-border bg-card hover:bg-secondary-bg"
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="font-medium">{s.name}</div>
                      <div className={`text-lg font-medium tabular-nums ${on ? "text-accent" : ""}`}>
                        ${(s.priceCents / 100).toFixed(0)}
                      </div>
                    </div>
                    <div className="text-xs text-fg-muted mt-1">{s.durationMin} min</div>
                  </button>
                );
              })}
            </div>

            {/* TODO: paste in the day-strip + time-bucket UI from the prototype's
                components/client-flow.jsx (DatetimeScreen). Hits /api/slots/week
                for availability. */}
            <div className="mt-6 text-sm text-fg-muted">
              [ Week calendar component goes here — swap your existing
              &lt;WeekCalendar /&gt; in for now ]
            </div>

            <button
              disabled={!canContinue}
              onClick={() => setStep(2)}
              className="btn-primary w-full mt-8 py-4 rounded-xl font-medium text-base"
            >
              Continue
            </button>
          </>
        )}

        {step === 2 && service && slot && (
          <>
            {/* Summary strip */}
            <div className="mt-5 flex items-center gap-3 rounded-xl border border-[color-mix(in_oklab,var(--accent)_30%,var(--border))] bg-[color-mix(in_oklab,var(--accent)_10%,var(--card))] px-4 py-3">
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm">{service.name}</div>
                <div className="text-xs text-fg-muted mt-0.5">{slot.label}</div>
              </div>
              <div className="text-base font-medium tabular-nums">
                ${(service.priceCents / 100).toFixed(0)}
              </div>
            </div>

            {/* Fields */}
            <div className="mt-5 flex flex-col gap-3">
              <Field label="Full name"  value={name}  onChange={setName}  placeholder="Jordan Smith"/>
              <Field label="Email"      value={email} onChange={setEmail} placeholder="you@email.com" type="email"/>
              <Field label="Phone"      value={phone} onChange={setPhone} placeholder="+1 555 123 4567" type="tel"/>
            </div>

            {err && <p className="mt-3 text-sm text-destructive">{err}</p>}

            <button
              disabled={!canPay || pending}
              onClick={() => {
                setErr(null);
                startTransition(async () => {
                  try {
                    await createBookingAndCheckout({
                      serviceId: service.id,
                      startIso:  slot.startIso,
                      name, email, phone,
                    });
                  } catch (e: any) {
                    setErr(e?.message ?? "Something went wrong");
                  }
                });
              }}
              className="btn-primary w-full mt-6 py-4 rounded-xl font-medium text-base"
            >
              {pending ? "Processing…" : `Pay $${(service.priceCents / 100).toFixed(0)} & book`}
            </button>

            <button
              onClick={() => setStep(1)}
              className="w-full mt-2 py-3 text-sm text-fg-muted hover:text-fg"
            >
              Back
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function Field({
  label, value, onChange, placeholder, type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[11px] uppercase tracking-[0.08em] font-medium text-fg-muted">
        {label}
      </span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-xl bg-input-bg border border-border px-4 py-3.5 text-base outline-none focus:border-accent transition-colors"
      />
    </label>
  );
}
