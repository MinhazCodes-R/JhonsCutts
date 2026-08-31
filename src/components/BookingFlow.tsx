"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { createBookingAndCheckout } from "@/app/actions/book";
import type { Service } from "@/db/schema";
import SlotPicker, { type SelectedSlot } from "@/components/SlotPicker";

export default function BookingFlow({
  services,
  initialSlot,
}: {
  services: Service[];
  initialSlot?: SelectedSlot | null;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [service, setService] = useState<Service | null>(services[0] ?? null);
  const [slot, setSlot] = useState<SelectedSlot | null>(initialSlot ?? null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [pending, startTransition] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  const canContinue = !!service && !!slot;
  const canPay =
    canContinue &&
    name.trim().length > 0 &&
    /@/.test(email) &&
    phone.replace(/\D/g, "").length >= 7;

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="aurora" />

      <div className="mx-auto max-w-md px-5 pt-12 pb-40">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex flex-1 items-center gap-1.5">
            {[1, 2].map((i) => (
              <div
                key={i}
                className={`h-[3px] flex-1 rounded-sm transition-colors ${
                  i <= step ? "bg-accent" : "bg-border"
                }`}
              />
            ))}
          </div>
          <Link
            href="/my-bookings"
            className="shrink-0 text-xs text-fg-muted underline-offset-4 transition-colors hover:text-fg hover:underline"
          >
            My bookings
          </Link>
        </div>

        <h1 className="text-3xl font-medium tracking-tight">
          {step === 1 ? "Pick a service" : "Confirm & pay"}
        </h1>

        {step === 1 && (
          <>
            <div className="mt-5 flex flex-col gap-2">
              {services.map((s) => {
                const on = service?.id === s.id;
                return (
                  <button
                    key={s.id}
                    onClick={() => {
                      setService(s);
                      setSlot(null);
                    }}
                    className={`rounded-xl px-4 py-4 text-left transition-all active:scale-[0.98] ${
                      on
                        ? "border-2 border-accent bg-[color-mix(in_oklab,var(--accent)_22%,var(--card))] shadow-[0_4px_12px_-4px_color-mix(in_oklab,var(--accent)_45%,transparent)]"
                        : "border-2 border-border bg-card hover:bg-secondary-bg"
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="font-medium">{s.name}</div>
                      <div
                        className={`text-lg font-medium tabular-nums ${
                          on ? "text-accent" : ""
                        }`}
                      >
                        ${(s.priceCents / 100).toFixed(0)}
                      </div>
                    </div>
                    <div className="mt-1 text-xs text-fg-muted">{s.durationMin} min</div>
                  </button>
                );
              })}
            </div>

            {service && (
              <SlotPicker
                serviceId={service.id}
                selected={slot}
                onSelect={setSlot}
              />
            )}

            <button
              disabled={!canContinue}
              onClick={() => setStep(2)}
              className="btn-primary mt-8 w-full rounded-xl py-4 text-base font-medium"
            >
              Continue
            </button>
          </>
        )}

        {step === 2 && service && slot && (
          <>
            <div className="mt-5 flex items-center gap-3 rounded-xl border border-[color-mix(in_oklab,var(--accent)_30%,var(--border))] bg-[color-mix(in_oklab,var(--accent)_10%,var(--card))] px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium">{service.name}</div>
                <div className="mt-0.5 text-xs text-fg-muted">{slot.label}</div>
              </div>
              <div className="text-base font-medium tabular-nums">
                ${(service.priceCents / 100).toFixed(0)}
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-3">
              <Field label="Full name" value={name} onChange={setName} placeholder="Jordan Smith" />
              <Field
                label="Email"
                value={email}
                onChange={setEmail}
                placeholder="you@email.com"
                type="email"
              />
              <Field
                label="Phone"
                value={phone}
                onChange={setPhone}
                placeholder="+1 555 123 4567"
                type="tel"
              />
            </div>

            {err && <p className="mt-3 text-sm text-destructive">{err}</p>}

            <button
              disabled={!canPay || pending}
              onClick={() => {
                setErr(null);
                // Remember this email so /my-bookings can auto-load it.
                // Key must match src/components/MyBookingsClient.tsx.
                try {
                  localStorage.setItem("barber-app:booking-email", email.trim().toLowerCase());
                } catch {
                  /* localStorage unavailable (e.g. private mode); non-fatal */
                }
                startTransition(async () => {
                  try {
                    await createBookingAndCheckout({
                      serviceId: service.id,
                      startIso: slot.startIso,
                      clientName: name,
                      clientEmail: email,
                      clientPhone: phone,
                    });
                  } catch (e: any) {
                    if (e?.digest?.startsWith?.("NEXT_REDIRECT")) throw e;
                    setErr(e?.message ?? "Something went wrong");
                  }
                });
              }}
              className="btn-primary mt-6 w-full rounded-xl py-4 text-base font-medium"
            >
              {pending ? "Processing…" : `Pay $${(service.priceCents / 100).toFixed(0)} & book`}
            </button>

            <button
              onClick={() => setStep(1)}
              className="mt-2 w-full py-3 text-sm text-fg-muted hover:text-fg"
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
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-fg-muted">
        {label}
      </span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-xl border border-border bg-input-bg px-4 py-3.5 text-base outline-none transition-colors focus:border-accent"
      />
    </label>
  );
}
