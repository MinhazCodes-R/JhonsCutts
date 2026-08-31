import Link from "next/link";
import { loginAction } from "@/app/admin/actions";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="aurora" />
      <div className="mx-auto max-w-sm px-5 pt-24 pb-24">
        <Link href="/" className="text-sm text-fg-muted transition-colors hover:text-fg">
          ← Home
        </Link>
        <h1 className="mt-4 text-3xl font-medium tracking-tight">Admin</h1>
        <p className="mt-1 text-sm text-fg-muted">Sign in to manage services.</p>

        <form action={loginAction} className="mt-6 flex flex-col gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-fg-muted">
              Password
            </span>
            <input
              name="password"
              type="password"
              autoFocus
              required
              className="rounded-xl border-2 border-border bg-input-bg px-4 py-3.5 text-base outline-none transition-colors focus:border-accent"
            />
          </label>
          {error && <p className="text-sm text-destructive">Wrong password.</p>}
          <button
            type="submit"
            className="btn-primary mt-2 w-full rounded-xl py-4 text-base font-medium"
          >
            Sign in
          </button>
        </form>
      </div>
    </main>
  );
}
