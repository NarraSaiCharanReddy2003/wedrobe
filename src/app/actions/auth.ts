"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { newMcpKey, sha256 } from "@/lib/crypto";

export type FormState = { error?: string; ok?: string } | undefined;

const list = (v: FormDataEntryValue | null) =>
  String(v ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

const stylistSignup = z
  .object({
    name: z.string().trim().min(2, "Enter your name").max(80),
    email: z.string().trim().toLowerCase().email("Enter a valid email"),
    password: z.string().min(8, "Password must be at least 8 characters").max(100),
    city: z.string().trim().min(2, "Enter your city").max(60),
    specialities: z.array(z.string().max(40)).max(8),
    priceMin: z.coerce.number().int().min(0, "Enter a price"),
    priceMax: z.coerce.number().int().min(0, "Enter a price"),
    bio: z.string().trim().max(500),
  })
  .refine((d) => d.priceMin <= d.priceMax, { message: "Minimum price must not be more than maximum price" });

export async function signupStylistAction(_: FormState, form: FormData): Promise<FormState> {
  const parsed = stylistSignup.safeParse({
    name: form.get("name"),
    email: form.get("email"),
    password: form.get("password"),
    city: form.get("city"),
    specialities: list(form.get("specialities")),
    priceMin: form.get("priceMin"),
    priceMax: form.get("priceMax"),
    bio: form.get("bio") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const [exists] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, d.email)).limit(1);
  if (exists) return { error: "An account with this email already exists. Log in instead." };

  const [u] = await db
    .insert(schema.users)
    .values({ email: d.email, name: d.name, role: "stylist", passwordHash: await hashPassword(d.password) })
    .returning();
  await db.insert(schema.stylists).values({
    userId: u.id,
    city: d.city,
    specialities: d.specialities.length ? d.specialities : ["Wedding"],
    priceMin: d.priceMin,
    priceMax: d.priceMax,
    bio: d.bio,
    // Placeholder until the stylist generates a real link in Settings.
    mcpKeyHash: sha256("unset_" + newMcpKey()),
  });
  await createSession(u.id);
  redirect("/dashboard/settings?welcome=1");
}

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const next = String(form.get("next") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };
  const [u] = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
  if (!u || !(await verifyPassword(password, u.passwordHash))) {
    return { error: "That email and password don't match." };
  }
  await createSession(u.id);
  const fallback = u.role === "stylist" ? "/dashboard" : "/my-wedding";
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : fallback);
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}
