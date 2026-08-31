import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { asc, desc } from "drizzle-orm";
import { db } from "@/db/client";
import { services } from "@/db/schema";
import { ADMIN_COOKIE_NAME, verifyAdminCookie } from "@/lib/admin-auth";
import { logoutAction, updateServiceAction } from "@/app/admin/actions";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const c = await cookies();
  if (!verifyAdminCookie(c.get(ADMIN_COOKIE_NAME)?.value)) {
    redirect("/admin/login");
  }

  const all = await db
    .select()
    .from(services)
    .orderBy(desc(services.active), asc(services.name));

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="aurora" />
      <div className="mx-auto max-w-md px-5 pt-12 pb-24">
        <div className="flex items-center justify-between">
          <div>
            <Link
              href="/"
              className="text-sm text-fg-muted transition-colors hover:text-fg"
            >
              ← Home
            </Link>
            <h1 className="mt-3 text-3xl font-medium tracking-tight">Admin</h1>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              className="text-xs text-fg-muted underline-offset-4 transition-colors hover:text-fg hover:underline"
            >
              Logout
            </button>
          </form>
        </div>

        <h2 className="mt-8 text-[11px] font-medium uppercase tracking-[0.08em] text-fg-muted">
          Services
        </h2>
        <p className="mt-1 text-xs text-fg-muted">
          Customers see active services only. Existing bookings keep their original price.
        </p>

        <div className="mt-4 space-y-4">
          {all.map((s) => (
            <ServiceForm key={s.id} service={s} />
          ))}
        </div>
      </div>
    </main>
  );
}

function ServiceForm({ service }: { service: typeof services.$inferSelect }) {
  const priceDollars =
    service.priceCents % 100 === 0
      ? String(service.priceCents / 100)
      : (service.priceCents / 100).toFixed(2);

  return (
    <form
      action={updateServiceAction.bind(null, service.id)}
      className={`flex flex-col gap-3 rounded-xl border-2 p-4 transition-colors ${
        service.active ? "border-border bg-card" : "border-border bg-muted/40"
      }`}
    >
      <div className="flex items-center gap-3">
        <input
          name="name"
          defaultValue={service.name}
          required
          maxLength={80}
          className="flex-1 rounded-lg border-2 border-border bg-input-bg px-3 py-2 text-base font-medium outline-none transition-colors focus:border-accent"
        />
        <label className="flex items-center gap-2 text-xs text-fg-muted">
          <input
            type="checkbox"
            name="active"
            defaultChecked={service.active}
            className="h-4 w-4 accent-[var(--accent)]"
          />
          Active
        </label>
      </div>
      <div className="flex items-center gap-3">
        <label className="flex flex-1 flex-col gap-1">
          <span className="text-[10px] uppercase tracking-wider text-fg-muted">
            Duration (min)
          </span>
          <input
            name="durationMin"
            type="number"
            min={5}
            max={240}
            step={5}
            defaultValue={service.durationMin}
            required
            className="rounded-lg border-2 border-border bg-input-bg px-3 py-2 tabular-nums outline-none transition-colors focus:border-accent"
          />
        </label>
        <label className="flex flex-1 flex-col gap-1">
          <span className="text-[10px] uppercase tracking-wider text-fg-muted">Price ($)</span>
          <input
            name="priceDollars"
            type="number"
            min={0}
            max={10000}
            step={1}
            defaultValue={priceDollars}
            required
            className="rounded-lg border-2 border-border bg-input-bg px-3 py-2 tabular-nums outline-none transition-colors focus:border-accent"
          />
        </label>
      </div>
      <button
        type="submit"
        className="rounded-lg bg-accent py-2.5 text-sm font-medium text-accent-on transition-all active:scale-[0.97] hover:opacity-90"
      >
        Save
      </button>
    </form>
  );
}
