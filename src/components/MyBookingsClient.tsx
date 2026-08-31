"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

// Key must match the one used in src/components/BookingFlow.tsx
const EMAIL_KEY = "barber-app:booking-email";

export default function MyBookingsClient() {
  const router = useRouter();
  const params = useSearchParams();
  const currentEmail = params.get("email");
  const [hasSaved, setHasSaved] = useState(false);

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(EMAIL_KEY);
    } catch {
      return;
    }

    if (currentEmail) {
      // URL has an email — keep that as the saved one so next visit auto-loads it.
      const lc = currentEmail.trim().toLowerCase();
      if (lc !== saved) {
        try {
          localStorage.setItem(EMAIL_KEY, lc);
        } catch {
          /* non-fatal */
        }
      }
      setHasSaved(true);
      return;
    }

    if (saved) {
      router.replace(`/my-bookings?email=${encodeURIComponent(saved)}`);
      setHasSaved(true);
    }
  }, [currentEmail, router]);

  function forget() {
    try {
      localStorage.removeItem(EMAIL_KEY);
    } catch {
      /* non-fatal */
    }
    setHasSaved(false);
    router.replace("/my-bookings");
  }

  if (!hasSaved) return null;

  return (
    <button
      onClick={forget}
      className="text-xs text-fg-muted underline-offset-4 transition-colors hover:text-fg hover:underline"
    >
      Forget my email
    </button>
  );
}
