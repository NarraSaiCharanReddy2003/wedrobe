"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { createSession, getCurrentUser, hashPassword } from "@/lib/auth";
import { UserError, confirmPlan, setClientDecision } from "@/lib/plans";
import type { FormState } from "./auth";

const list = (v: FormDataEntryValue | null) =>
  String(v ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

const optInt = z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number().int().min(1).max(400).optional());

const requestSchema = z.object({
  stylistId: z.string().uuid(),
  totalBudget: z.coerce.number().int().min(1000, "Enter your total budget in rupees (at least ₹1,000)"),
  heightCm: optInt,
  chestIn: optInt,
  waistIn: optInt,
  fitPreference: z.string().trim().max(60),
  coloursLike: z.array(z.string().max(40)).max(10),
  coloursAvoid: z.array(z.string().max(40)).max(10),
  styleNote: z.string().trim().max(1000),
});

const FUNCTION_NAMES = ["Engagement", "Haldi", "Mehendi", "Sangeet", "Wedding", "Reception"];

export async function requestStylistAction(_: FormState, form: FormData): Promise<FormState> {
  const parsed = requestSchema.safeParse({
    stylistId: form.get("stylistId"),
    totalBudget: form.get("totalBudget"),
    heightCm: form.get("heightCm"),
    chestIn: form.get("chestIn"),
    waistIn: form.get("waistIn"),
    fitPreference: form.get("fitPreference") ?? "",
    coloursLike: list(form.get("coloursLike")),
    coloursAvoid: list(form.get("coloursAvoid")),
    styleNote: form.get("styleNote") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  const fns: { name: string; date: string | null }[] = [];
  for (const name of FUNCTION_NAMES) {
    if (form.get(`fn_${name}`) === "on") {
      const date = String(form.get(`date_${name}`) ?? "");
      fns.push({ name, date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null });
    }
  }
  const custom = String(form.get("fn_custom") ?? "").trim();
  if (custom) {
    const date = String(form.get("date_custom") ?? "");
    fns.push({ name: custom.slice(0, 40), date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null });
  }
  if (fns.length === 0) return { error: "Choose at least one function." };

  const [stylist] = await db.select({ id: schema.stylists.id }).from(schema.stylists).where(eq(schema.stylists.id, d.stylistId)).limit(1);
  if (!stylist) return { error: "That stylist no longer exists." };

  let user = await getCurrentUser();
  if (user && user.role !== "client") return { error: "You are logged in as a stylist. Log out to request a stylist as a client." };

  if (!user) {
    const acct = z
      .object({
        name: z.string().trim().min(2, "Enter your name").max(80),
        email: z.string().trim().toLowerCase().email("Enter a valid email"),
        password: z.string().min(8, "Password must be at least 8 characters").max(100),
      })
      .safeParse({ name: form.get("name"), email: form.get("email"), password: form.get("password") });
    if (!acct.success) return { error: acct.error.issues[0].message };
    const [exists] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, acct.data.email)).limit(1);
    if (exists) return { error: "An account with this email already exists. Log in first, then send your request." };
    const [u] = await db
      .insert(schema.users)
      .values({ email: acct.data.email, name: acct.data.name, role: "client", passwordHash: await hashPassword(acct.data.password) })
      .returning();
    await createSession(u.id);
    user = { id: u.id, name: u.name, email: u.email, role: "client", stylistId: null };
  }

  const [c] = await db
    .insert(schema.clients)
    .values({
      userId: user.id,
      stylistId: stylist.id,
      status: "requested",
      heightCm: d.heightCm ?? null,
      chestIn: d.chestIn ?? null,
      waistIn: d.waistIn ?? null,
      fitPreference: d.fitPreference,
      coloursLike: d.coloursLike,
      coloursAvoid: d.coloursAvoid,
      styleNote: d.styleNote,
      totalBudget: d.totalBudget,
    })
    .returning();
  await db.insert(schema.functions).values(fns.map((f) => ({ clientId: c.id, name: f.name, eventDate: f.date, budget: 0 })));
  redirect("/my-wedding?sent=1");
}

export async function decisionAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user || user.role !== "client") return { error: "Please log in again." };
  const lookId = String(form.get("lookId") ?? "");
  const decision = form.get("decision") === "approved" ? "approved" : "rejected";
  const comment = String(form.get("comment") ?? "").slice(0, 1000);
  if (decision === "rejected" && !comment.trim()) {
    return { error: "Tell your stylist what to change, so they can fix it." };
  }
  try {
    await setClientDecision(user.id, lookId, decision, comment);
  } catch (e) {
    if (e instanceof UserError) return { error: e.message };
    throw e;
  }
  revalidatePath("/my-wedding");
  return { ok: decision === "approved" ? "Approved" : "Sent to your stylist" };
}

export async function confirmPlanAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user || user.role !== "client") return { error: "Please log in again." };
  try {
    await confirmPlan(user.id, String(form.get("planId") ?? ""));
  } catch (e) {
    if (e instanceof UserError) return { error: e.message };
    throw e;
  }
  revalidatePath("/my-wedding");
  return { ok: "Plan confirmed" };
}
