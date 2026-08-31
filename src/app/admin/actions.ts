"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { services } from "@/db/schema";
import {
  ADMIN_COOKIE_MAX_AGE,
  ADMIN_COOKIE_NAME,
  checkPassword,
  makeAdminCookieValue,
  verifyAdminCookie,
} from "@/lib/admin-auth";

async function requireAdmin() {
  const c = await cookies();
  if (!verifyAdminCookie(c.get(ADMIN_COOKIE_NAME)?.value)) {
    throw new Error("Unauthorized");
  }
}

export async function loginAction(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  if (!checkPassword(password)) {
    redirect("/admin/login?error=1");
  }
  const c = await cookies();
  c.set(ADMIN_COOKIE_NAME, makeAdminCookieValue(), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_COOKIE_MAX_AGE,
    secure: process.env.NODE_ENV === "production",
  });
  redirect("/admin");
}

export async function logoutAction() {
  const c = await cookies();
  c.delete(ADMIN_COOKIE_NAME);
  redirect("/admin/login");
}

const UpdateInput = z.object({
  name: z.string().trim().min(1).max(80),
  durationMin: z.coerce.number().int().min(5).max(240),
  priceDollars: z.coerce.number().min(0).max(10_000),
});

export async function updateServiceAction(serviceId: string, formData: FormData) {
  await requireAdmin();
  const parsed = UpdateInput.parse({
    name: formData.get("name"),
    durationMin: formData.get("durationMin"),
    priceDollars: formData.get("priceDollars"),
  });
  const active = formData.get("active") !== null;

  await db
    .update(services)
    .set({
      name: parsed.name,
      durationMin: parsed.durationMin,
      priceCents: Math.round(parsed.priceDollars * 100),
      active,
    })
    .where(eq(services.id, serviceId));

  revalidatePath("/admin");
  revalidatePath("/");
}
