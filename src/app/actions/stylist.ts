"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireStylist } from "@/lib/auth";
import { defaultSplit } from "@/lib/budget";
import { newMcpKey, sha256 } from "@/lib/crypto";
import {
  UserError,
  addLook,
  createRevision,
  deleteLook,
  discardDraft,
  getClientForStylist,
  publishPlan,
  savePlanDraft,
  setLookPhoto,
  updateLook,
} from "@/lib/plans";
import type { FormState } from "./auth";

async function guard<T>(fn: () => Promise<T>): Promise<{ error: string } | { value: T }> {
  try {
    return { value: await fn() };
  } catch (e) {
    if (e instanceof UserError) return { error: e.message };
    throw e;
  }
}

// ---------- Requests & budgets ----------

export async function acceptRequestAction(form: FormData) {
  const me = await requireStylist();
  const clientId = String(form.get("clientId") ?? "");
  const c = await getClientForStylist(me.stylistId, clientId);
  if (!c || c.status !== "requested") return;
  await db.update(schema.clients).set({ status: "accepted" }).where(eq(schema.clients.id, c.id));
  const split = defaultSplit(c.totalBudget, c.functions.length);
  for (let i = 0; i < c.functions.length; i++) {
    await db.update(schema.functions).set({ budget: split[i] }).where(eq(schema.functions.id, c.functions[i].id));
  }
  revalidatePath("/dashboard");
  redirect(`/dashboard/clients/${c.id}`);
}

export async function declineRequestAction(form: FormData) {
  const me = await requireStylist();
  const clientId = String(form.get("clientId") ?? "");
  await db
    .update(schema.clients)
    .set({ status: "declined" })
    .where(and(eq(schema.clients.id, clientId), eq(schema.clients.stylistId, me.stylistId), eq(schema.clients.status, "requested")));
  revalidatePath("/dashboard");
}

export async function updateBudgetsAction(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireStylist();
  const c = await getClientForStylist(me.stylistId, String(form.get("clientId") ?? ""));
  if (!c) return { error: "Client not found." };
  const total = Number(form.get("totalBudget"));
  if (!Number.isInteger(total) || total < 0) return { error: "Total budget must be a whole number of rupees." };
  const updates: { id: string; budget: number }[] = [];
  for (const f of c.functions) {
    const v = Number(form.get(`budget_${f.id}`));
    if (!Number.isInteger(v) || v < 0) return { error: `Budget for ${f.name} must be a whole number of rupees.` };
    updates.push({ id: f.id, budget: v });
  }
  await db.update(schema.clients).set({ totalBudget: total }).where(eq(schema.clients.id, c.id));
  for (const u of updates) await db.update(schema.functions).set({ budget: u.budget }).where(eq(schema.functions.id, u.id));
  revalidatePath(`/dashboard/clients/${c.id}`);
  const sum = updates.reduce((s, u) => s + u.budget, 0);
  return sum === total ? { ok: "Budgets saved." } : { ok: `Saved. Note: function budgets add up to ₹${sum.toLocaleString("en-IN")}, not ₹${total.toLocaleString("en-IN")}.` };
}

// ---------- Claude connection ----------

export async function regenerateKeyAction(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _prev: { key?: string; error?: string } | undefined,
): Promise<{ key?: string; error?: string }> {
  const me = await requireStylist();
  const key = newMcpKey();
  await db.update(schema.stylists).set({ mcpKeyHash: sha256(key), mcpKeyCreatedAt: new Date() }).where(eq(schema.stylists.id, me.stylistId));
  revalidatePath("/dashboard/settings");
  return { key };
}

// ---------- Plans ----------

export async function startBlankDraftAction(form: FormData) {
  const me = await requireStylist();
  const clientId = String(form.get("clientId") ?? "");
  const c = await getClientForStylist(me.stylistId, clientId);
  if (!c || c.functions.length === 0) return;
  const r = await guard(() =>
    savePlanDraft(
      me.stylistId,
      clientId,
      { looks: [{ function: c.functions[0].name, title: "New look", items: [{ name: "Outfit", price: 0 }] }] },
      "stylist",
    ),
  );
  if ("value" in r) redirect(`/dashboard/plans/${r.value.plan_id}`);
}

export async function createRevisionAction(form: FormData) {
  const me = await requireStylist();
  const r = await guard(() => createRevision(me.stylistId, String(form.get("clientId") ?? ""), "stylist"));
  if ("value" in r) redirect(`/dashboard/plans/${r.value.plan_id}`);
}

const itemsSchema = z
  .array(
    z.object({
      name: z.string().trim().min(1, "Every item needs a name").max(80),
      price: z.coerce.number().int("Prices must be whole rupees").min(0, "Prices cannot be negative"),
      colour: z.string().trim().max(40).optional().nullable(),
    }),
  )
  .min(1, "A look needs at least one item");

const lookFormSchema = z.object({
  title: z.string().trim().min(1, "Give the look a title").max(120),
  function: z.string().min(1),
  colours: z.array(z.string().max(40)).max(6),
  fabric: z.string().trim().max(200),
  styling_note: z.string().trim().max(1000),
  items: itemsSchema,
});

function parseLookForm(form: FormData) {
  let items: unknown = [];
  try {
    items = JSON.parse(String(form.get("items") ?? "[]"));
  } catch {
    /* handled by schema */
  }
  return lookFormSchema.safeParse({
    title: form.get("title"),
    function: form.get("function"),
    colours: String(form.get("colours") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    fabric: form.get("fabric") ?? "",
    styling_note: form.get("styling_note") ?? "",
    items,
  });
}

export async function saveLookAction(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireStylist();
  const parsed = parseLookForm(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const lookId = String(form.get("lookId") ?? "");
  const planId = String(form.get("planId") ?? "");
  const r = await guard(() => updateLook(me.stylistId, lookId, parsed.data, "stylist"));
  if ("error" in r) return { error: r.error };
  revalidatePath(`/dashboard/plans/${planId}`);
  return { ok: "Saved" };
}

export async function addLookAction(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireStylist();
  const planId = String(form.get("planId") ?? "");
  const r = await guard(() =>
    addLook(me.stylistId, planId, { function: String(form.get("function") ?? ""), title: "New look", items: [{ name: "Outfit", price: 0 }] }, "stylist"),
  );
  if ("error" in r) return { error: r.error };
  revalidatePath(`/dashboard/plans/${planId}`);
  return { ok: "Look added" };
}

export async function deleteLookAction(form: FormData) {
  const me = await requireStylist();
  const r = await guard(() => deleteLook(me.stylistId, String(form.get("lookId") ?? ""), "stylist"));
  if ("value" in r) revalidatePath(`/dashboard/plans/${r.value}`);
}

const MAX_PHOTO_BYTES = 3.5 * 1024 * 1024;

export async function uploadPhotoAction(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireStylist();
  const lookId = String(form.get("lookId") ?? "");
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a photo first." };
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return { error: "Use a JPG, PNG or WebP photo." };
  if (file.size > MAX_PHOTO_BYTES) return { error: "That photo is too large. Use one under 3.5 MB." };
  const data = Buffer.from(await file.arrayBuffer());
  const [photo] = await db.insert(schema.photos).values({ ownerStylistId: me.stylistId, contentType: file.type, data }).returning({ id: schema.photos.id });
  const r = await guard(() => setLookPhoto(me.stylistId, lookId, photo.id));
  if ("error" in r) return { error: r.error };
  revalidatePath(`/dashboard/plans/${r.value}`);
  return { ok: "Photo added" };
}

export async function removePhotoAction(form: FormData) {
  const me = await requireStylist();
  const r = await guard(() => setLookPhoto(me.stylistId, String(form.get("lookId") ?? ""), null));
  if ("value" in r) revalidatePath(`/dashboard/plans/${r.value}`);
}

export async function publishAction(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireStylist();
  const planId = String(form.get("planId") ?? "");
  const r = await guard(() => publishPlan(me.stylistId, planId));
  if ("error" in r) return { error: r.error };
  revalidatePath(`/dashboard/plans/${planId}`);
  revalidatePath("/dashboard");
  return { ok: "Published. Your client can see it now." };
}

export async function discardDraftAction(form: FormData) {
  const me = await requireStylist();
  const r = await guard(() => discardDraft(me.stylistId, String(form.get("planId") ?? "")));
  if ("value" in r) redirect(`/dashboard/clients/${r.value}`);
}
