# Integration guide — Sunset design → JhonsCutts repo

Your stack: **Next.js 15 · React 19 · Tailwind 3.4 · Drizzle · Stripe**.
The prototype is plain React + CSS vars. Tokens transfer 1:1; here's
the path.

## TL;DR

```
prototype file                   →   your repo
─────────────────────────────────────────────────────────────
styles/tokens.css                →   src/app/globals.css       (replace)
styles/pazzazz.css               →   src/app/globals.css       (merge in)
                                 →   tailwind.config.ts        (replace)

components/client-flow.jsx       →   src/components/BookingFlow.tsx
                                 →   src/components/WeekCalendar.tsx
                                 →   src/app/book/success/page.tsx
                                 →   src/app/manage/[token]/page.tsx
                                 →   src/app/manage/[token]/reschedule/page.tsx
```

This `handoff/` folder contains drop-in versions of the first 3.
The rest follow the same pattern.

---

## Step 1 — Tokens

1. Replace `src/app/globals.css` with `handoff/globals.css`.
2. Replace `tailwind.config.ts` with `handoff/tailwind.config.ts`.
3. Set the theme on `<html>` in `src/app/layout.tsx`:

   ```tsx
   <html lang="en" data-theme="sunset">
   ```

   That's it — every Tailwind utility (`bg-card`, `text-fg-muted`,
   `border-border`, `bg-accent`, etc.) now resolves to the right value
   and re-themes when you change `data-theme`.

4. (Optional) Add a theme-switcher cookie/localStorage hook later if
   you want users to pick Ocean / Midnight. For now Sunset is default.

---

## Step 2 — Class cheat sheet

| Prototype CSS var          | Tailwind class             | Use for                            |
|----------------------------|----------------------------|------------------------------------|
| `var(--bg)`                | `bg-bg`                    | Page background                    |
| `var(--card)`              | `bg-card`                  | Card surfaces                      |
| `var(--secondary-bg)`      | `bg-secondary-bg`          | Slightly raised surface            |
| `var(--muted)`             | `bg-muted`                 | Disabled, inactive chips           |
| `var(--fg)`                | `text-fg`                  | Default text                       |
| `var(--fg-muted)`          | `text-fg-muted`            | Subtext, labels                    |
| `var(--accent)`            | `bg-accent` / `text-accent`| Primary brand color                |
| `var(--accent-2)`          | `bg-accent-2`              | Secondary pop, gradient endpoint   |
| `var(--accent-on)`         | `text-accent-on`           | Text on accent buttons             |
| `var(--border)`            | `border-border`            | All hairlines                      |
| `var(--destructive)`       | `text-destructive`         | Errors, cancel                     |
| `var(--success)`           | `text-success`             | Success states                     |

For anything in-between, use arbitrary values:
```tsx
className="bg-[color-mix(in_oklab,var(--accent)_12%,var(--card))]"
```

---

## Step 3 — Primary button

Wherever you have a CTA, use the `.btn-primary` utility class
(defined in `globals.css`). It includes the gradient, the shadow,
the hover, and the pressed state.

```tsx
<button className="btn-primary w-full py-4 rounded-xl font-medium">
  Pay $50 & book
</button>
```

---

## Step 4 — Aurora background

Add `<div className="aurora" />` as the first child of any screen
container you want lit up (hero, success, manage). The container must
be `position: relative` so the aurora can absolute-fill it. Page
content auto-bumps to `z-index: 1` (rule lives in `globals.css`).

```tsx
<div className="relative min-h-screen overflow-hidden">
  <div className="aurora" />
  {/* your content */}
</div>
```

---

## Step 5 — Port the components

`handoff/BookingFlow.tsx` is a 1:1 port of your existing
`src/components/BookingFlow.tsx` — same server action call, same
state shape, just restyled. **Drop it in to replace your existing
file.** The slot-picker placeholder calls out where to put the
ported `<WeekCalendar/>`.

For the day-strip + time-bucket picker (the much nicer mobile UI
than the week-grid):

1. Copy `components/client-flow.jsx` → look at `DatetimeScreen`,
   `DayChip`, `SlotsGrid`.
2. Rewrite as `WeekCalendar.tsx`. The API stays the same — it
   calls `/api/slots/week` already and returns `{startIso, label}[]`
   per day.
3. The day chip needs the `count` per day. Either:
   - Have `/api/slots/week` return `{ days: [{date, slots[]}] }`
     and derive count client-side, OR
   - Add a `count` field to each day in the API response.

For success + manage pages, the patterns are:
- `SuccessScreen` → the animated check + ticket + perforation notches
- `ManageScreen`  → the status banner + cancel-with-refund flow

Both translate to Tailwind by following the cheat sheet.

---

## Step 6 — Server Action shape (already matches!)

Your `createBookingAndCheckout` in `src/app/actions/book.ts` already
takes `{ serviceId, startIso, name, email, phone }` — no shape changes
needed. Same for `cancelBooking`, `rescheduleBooking` in `manage.ts`.

---

## Gotchas

- **`color-mix()` in Tailwind arbitrary values** needs no-space syntax
  and underscores between args: `bg-[color-mix(in_oklab,var(--accent)_12%,var(--card))]`.
  Yes, it's ugly. You can promote the common ones to component classes
  in globals.css if you'd rather.
- **React 19 + `useTransition`**: my port uses it. Your existing code
  already does too, so this is a no-op.
- **Inter font**: I `@import` it in globals.css for simplicity. If
  you prefer, use `next/font` in `layout.tsx` and pass the variable
  name into `--font-sans` instead.
- **`data-theme="sunset"` on `<html>`** matters: the `:root` fallback
  is there too, but explicit is safer.

---

## What's NOT in this folder

- The barber-facing app (Today / Week / Clients / Settings). That's
  a separate route or app — you don't have it in the repo yet. When
  you build it, put it under `src/app/admin/` (or similar), gated
  behind auth, and use the same tokens.
- The Tweaks panel — that's a prototype-only tool. Don't ship it.

---

Holler if anything in here doesn't fit — happy to port a specific
component fully if it'd save you time.
