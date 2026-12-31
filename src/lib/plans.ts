// Core WedRobe operations, shared by the MCP server (used by Claude) and the web app.
// Every function that takes a stylistId only touches that stylist's own clients.

import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Actor } from "@/db/schema";
import { planSummary } from "./budget";
import { sha256 } from "./crypto";

/** An error whose message is safe and useful to show to the stylist or to Claude. */
export class UserError extends Error {}

// ---------- Lookups ----------

export async function getStylistByMcpKey(key: string) {
  if (!key) return null;
  const rows = await db
    .select({ id: schema.stylists.id, name: schema.users.name })
    .from(schema.stylists)
    .innerJoin(schema.users, eq(schema.users.id, schema.stylists.userId))
    .where(eq(schema.stylists.mcpKeyHash, sha256(key)))
    .limit(1);
  return rows[0] ?? null;
}

export async function listClientsForStylist(stylistId: string) {
  const rows = await db
    .select({
      id: schema.clients.id,
      name: schema.users.name,
      email: schema.users.email,
      status: schema.clients.status,
      totalBudget: schema.clients.totalBudget,
      createdAt: schema.clients.createdAt,
    })
    .from(schema.clients)
    .innerJoin(schema.users, eq(schema.users.id, schema.clients.userId))
    .where(and(eq(schema.clients.stylistId, stylistId), ne(schema.clients.status, "declined")))
    .orderBy(desc(schema.clients.createdAt));

  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const fns = await db
    .select()
    .from(schema.functions)
    .where(inArray(schema.functions.clientId, ids))
    .orderBy(asc(schema.functions.eventDate), asc(schema.functions.createdAt));
  const allPlans = await db
    .select()
    .from(schema.plans)
    .where(inArray(schema.plans.clientId, ids))
    .orderBy(desc(schema.plans.version));

  const pendingFeedback = await db
    .select({ clientId: schema.plans.clientId, count: sql<number>`count(*)::int` })
    .from(schema.looks)
    .innerJoin(schema.plans, eq(schema.plans.id, schema.looks.planId))
    .where(and(inArray(schema.plans.clientId, ids), eq(schema.plans.status, "published"), eq(schema.looks.clientDecision, "rejected")))
    .groupBy(schema.plans.clientId);

  return rows.map((r) => {
    const latest = allPlans.find((p) => p.clientId === r.id);
    return {
      ...r,
      functions: fns.filter((f) => f.clientId === r.id).map((f) => ({ name: f.name, date: f.eventDate, budget: f.budget })),
      latestPlan: latest ? { id: latest.id, version: latest.version, status: latest.status } : null,
      rejectedLooks: pendingFeedback.find((p) => p.clientId === r.id)?.count ?? 0,
    };
  });
}

export async function getClientForStylist(stylistId: string, clientId: string) {
  if (!isUuid(clientId)) return null;
  const rows = await db
    .select({ client: schema.clients, name: schema.users.name, email: schema.users.email })
    .from(schema.clients)
    .innerJoin(schema.users, eq(schema.users.id, schema.clients.userId))
    .where(and(eq(schema.clients.id, clientId), eq(schema.clients.stylistId, stylistId)))
    .limit(1);
  if (!rows[0]) return null;
  const fns = await getFunctions(clientId);
  return { ...rows[0].client, name: rows[0].name, email: rows[0].email, functions: fns };
}

export async function getFunctions(clientId: string) {
  return db
    .select()
    .from(schema.functions)
    .where(eq(schema.functions.clientId, clientId))
    .orderBy(asc(schema.functions.eventDate), asc(schema.functions.createdAt));
}

export async function getPlansForClient(clientId: string) {
  return db.select().from(schema.plans).where(eq(schema.plans.clientId, clientId)).orderBy(desc(schema.plans.version));
}

export type LookWithItems = typeof schema.looks.$inferSelect & {
  items: (typeof schema.lookItems.$inferSelect)[];
};

export async function getLooks(planId: string): Promise<LookWithItems[]> {
  const ls = await db.select().from(schema.looks).where(eq(schema.looks.planId, planId)).orderBy(asc(schema.looks.position), asc(schema.looks.createdAt));
  if (ls.length === 0) return [];
  const items = await db
    .select()
    .from(schema.lookItems)
    .where(inArray(schema.lookItems.lookId, ls.map((l) => l.id)))
    .orderBy(asc(schema.lookItems.position), asc(schema.lookItems.createdAt));
  return ls.map((l) => ({ ...l, items: items.filter((i) => i.lookId === l.id) }));
}

/** Plan + client + functions + looks + budget summary, for a stylist. */
export async function getPlanForStylist(stylistId: string, planId: string) {
  if (!isUuid(planId)) return null;
  const [plan] = await db.select().from(schema.plans).where(eq(schema.plans.id, planId)).limit(1);
  if (!plan) return null;
  const client = await getClientForStylist(stylistId, plan.clientId);
  if (!client) return null;
  const lks = await getLooks(plan.id);
  const summary = planSummary(client.functions, lks, client.totalBudget);
  const activity = await db
    .select()
    .from(schema.activityLog)
    .where(eq(schema.activityLog.planId, plan.id))
    .orderBy(desc(schema.activityLog.createdAt))
    .limit(30);
  return { plan, client, looks: lks, summary, activity };
}

// ---------- Activity ----------

async function log(planId: string, actor: Actor, action: string, detail: Record<string, unknown> = {}) {
  await db.insert(schema.activityLog).values({ planId, actor, action, detail });
}

// ---------- Profile for Claude ----------

export async function clientProfileForClaude(stylistId: string, clientId: string) {
  const c = await getClientForStylist(stylistId, clientId);
  if (!c) throw new UserError(`No client with id ${clientId} for this stylist. Call list_my_clients to see valid ids.`);
  const plans = await getPlansForClient(c.id);
  const latest = plans[0];
  return {
    client_id: c.id,
    name: c.name,
    request_status: c.status,
    measurements: { height_cm: c.heightCm, chest_in: c.chestIn, waist_in: c.waistIn },
    fit_preference: c.fitPreference,
    colours_like: c.coloursLike,
    colours_avoid: c.coloursAvoid,
    style_note: c.styleNote,
    total_budget_inr: c.totalBudget,
    functions: c.functions.map((f) => ({ name: f.name, date: f.eventDate, budget_inr: f.budget })),
    plans: plans.map((p) => ({ plan_id: p.id, version: p.version, status: p.status })),
    latest_plan: latest ? { plan_id: latest.id, version: latest.version, status: latest.status } : null,
  };
}

export async function feedbackForClaude(stylistId: string, clientId: string, version?: number) {
  const c = await getClientForStylist(stylistId, clientId);
  if (!c) throw new UserError(`No client with id ${clientId} for this stylist.`);
  const plans = await getPlansForClient(c.id);
  const plan =
    version !== undefined
      ? plans.find((p) => p.version === version)
      : plans.find((p) => p.status === "published" || p.status === "approved");
  if (!plan) {
    throw new UserError(
      version !== undefined
        ? `Plan version ${version} does not exist for ${c.name}.`
        : `${c.name} has no published plan yet, so there is no feedback. The stylist must publish a plan first.`,
    );
  }
  const lks = await getLooks(plan.id);
  const fnName = (id: string) => c.functions.find((f) => f.id === id)?.name ?? "Unknown";
  return {
    client: c.name,
    plan_id: plan.id,
    version: plan.version,
    status: plan.status,
    looks: lks.map((l) => ({
      look_id: l.id,
      function: fnName(l.functionId),
      title: l.title,
      decision: l.clientDecision,
      comment: l.clientComment,
    })),
    counts: {
      approved: lks.filter((l) => l.clientDecision === "approved").length,
      rejected: lks.filter((l) => l.clientDecision === "rejected").length,
      pending: lks.filter((l) => l.clientDecision === "pending").length,
    },
  };
}

// ---------- Writing plans ----------

export type ItemInput = { name: string; price: number; colour?: string | null; notes?: string | null };
export type LookInput = {
  function: string;
  title: string;
  colours?: string[];
  fabric?: string;
  styling_note?: string;
  items: ItemInput[];
};

function resolveFunction(fns: { id: string; name: string }[], name: string) {
  const f = fns.find((x) => x.name.trim().toLowerCase() === name.trim().toLowerCase());
  if (!f) {
    throw new UserError(`Unknown function "${name}". This client's functions are: ${fns.map((x) => x.name).join(", ")}.`);
  }
  return f;
}

async function insertItems(lookId: string, items: ItemInput[]) {
  if (items.length === 0) return;
  await db.insert(schema.lookItems).values(
    items.map((it, i) => ({
      lookId,
      name: it.name.trim(),
      price: Math.round(it.price),
      colour: it.colour ?? null,
      notes: it.notes ?? null,
      position: i,
    })),
  );
}

async function openDraft(clientId: string) {
  const [d] = await db
    .select()
    .from(schema.plans)
    .where(and(eq(schema.plans.clientId, clientId), eq(schema.plans.status, "draft")))
    .limit(1);
  return d ?? null;
}

async function nextVersion(clientId: string) {
  const [row] = await db
    .select({ v: sql<number>`coalesce(max(${schema.plans.version}), 0)::int` })
    .from(schema.plans)
    .where(eq(schema.plans.clientId, clientId));
  return (row?.v ?? 0) + 1;
}

export async function budgetResult(stylistId: string, planId: string) {
  const p = await getPlanForStylist(stylistId, planId);
  if (!p) throw new UserError("Plan not found.");
  return {
    plan_id: p.plan.id,
    version: p.plan.version,
    status: p.plan.status,
    totals: p.summary.perFunction.map((f) => ({
      function: f.function,
      budget_inr: f.budget,
      total_inr: f.total,
      remaining_inr: f.remaining,
      used_pct: f.usedPct,
    })),
    wedding_total_inr: p.summary.grandTotal,
    total_budget_inr: p.summary.totalBudget,
    warnings: p.summary.warnings,
  };
}

export async function savePlanDraft(
  stylistId: string,
  clientId: string,
  input: { summary?: string; looks: LookInput[]; replace_existing_draft?: boolean },
  actor: Actor,
) {
  const c = await getClientForStylist(stylistId, clientId);
  if (!c) throw new UserError(`No client with id ${clientId} for this stylist. Call list_my_clients to see valid ids.`);
  if (c.status !== "accepted") throw new UserError(`${c.name}'s request has not been accepted yet. The stylist must accept it in WedRobe first.`);
  if (input.looks.length === 0) throw new UserError("A plan needs at least one look.");
  const resolved = input.looks.map((l) => ({ look: l, fn: resolveFunction(c.functions, l.function) }));

  const existing = await openDraft(c.id);
  if (existing && !input.replace_existing_draft) {
    throw new UserError(
      `${c.name} already has an open draft (version ${existing.version}, plan_id ${existing.id}). Use update_look to change it, or call save_plan_draft again with replace_existing_draft: true to replace it.`,
    );
  }

  let planId: string;
  let version: number;
  if (existing) {
    await db.delete(schema.looks).where(eq(schema.looks.planId, existing.id));
    await db.update(schema.plans).set({ summary: input.summary ?? existing.summary, createdBy: actor }).where(eq(schema.plans.id, existing.id));
    planId = existing.id;
    version = existing.version;
    await log(planId, actor, "replaced_draft", { looks: input.looks.length });
  } else {
    version = await nextVersion(c.id);
    const [p] = await db
      .insert(schema.plans)
      .values({ clientId: c.id, version, status: "draft", createdBy: actor, summary: input.summary ?? "" })
      .returning();
    planId = p.id;
    await log(planId, actor, "created_draft", { version, looks: input.looks.length });
  }

  for (let i = 0; i < resolved.length; i++) {
    const { look, fn } = resolved[i];
    const [row] = await db
      .insert(schema.looks)
      .values({
        planId,
        functionId: fn.id,
        title: look.title.trim(),
        colours: look.colours ?? [],
        fabric: look.fabric ?? "",
        stylingNote: look.styling_note ?? "",
        position: i,
      })
      .returning();
    await insertItems(row.id, look.items);
  }
  return budgetResult(stylistId, planId);
}

export async function createRevision(stylistId: string, clientId: string, actor: Actor) {
  const c = await getClientForStylist(stylistId, clientId);
  if (!c) throw new UserError(`No client with id ${clientId} for this stylist.`);
  const existing = await openDraft(c.id);
  if (existing) {
    return { already_existed: true, ...(await draftLooksForClaude(stylistId, existing.id)) };
  }
  const plans = await getPlansForClient(c.id);
  const source = plans.find((p) => p.status === "published") ?? plans.find((p) => p.status === "approved");
  if (!source) throw new UserError(`${c.name} has no published plan to revise. Use save_plan_draft to create the first plan.`);
  if (source.status === "approved") throw new UserError(`${c.name} has already confirmed the plan (version ${source.version}). It is locked.`);

  const version = await nextVersion(c.id);
  const [p] = await db
    .insert(schema.plans)
    .values({ clientId: c.id, version, status: "draft", createdBy: actor, summary: source.summary })
    .returning();
  const srcLooks = await getLooks(source.id);
  for (const l of srcLooks) {
    const [row] = await db
      .insert(schema.looks)
      .values({
        planId: p.id,
        functionId: l.functionId,
        title: l.title,
        colours: l.colours,
        fabric: l.fabric,
        stylingNote: l.stylingNote,
        photoId: l.photoId,
        clientDecision: l.clientDecision,
        clientComment: l.clientComment,
        position: l.position,
      })
      .returning();
    await insertItems(row.id, l.items);
  }
  await log(p.id, actor, "created_revision", { from_version: source.version, version });
  return { already_existed: false, ...(await draftLooksForClaude(stylistId, p.id)) };
}

async function draftLooksForClaude(stylistId: string, planId: string) {
  const p = await getPlanForStylist(stylistId, planId);
  if (!p) throw new UserError("Plan not found.");
  const fnName = (id: string) => p.client.functions.find((f) => f.id === id)?.name ?? "Unknown";
  return {
    plan_id: p.plan.id,
    version: p.plan.version,
    status: p.plan.status,
    looks: p.looks.map((l) => ({
      look_id: l.id,
      function: fnName(l.functionId),
      title: l.title,
      colours: l.colours,
      fabric: l.fabric,
      styling_note: l.stylingNote,
      items: l.items.map((i) => ({ name: i.name, price_inr: i.price, colour: i.colour })),
      client_decision: l.clientDecision,
      client_comment: l.clientComment,
    })),
  };
}

export type LookPatch = {
  title?: string;
  colours?: string[];
  fabric?: string;
  styling_note?: string;
  function?: string;
  items?: ItemInput[];
};

async function lookForStylist(stylistId: string, lookId: string) {
  if (!isUuid(lookId)) throw new UserError(`Look ${lookId} not found.`);
  const [row] = await db
    .select({ look: schema.looks, plan: schema.plans, clientStylist: schema.clients.stylistId })
    .from(schema.looks)
    .innerJoin(schema.plans, eq(schema.plans.id, schema.looks.planId))
    .innerJoin(schema.clients, eq(schema.clients.id, schema.plans.clientId))
    .where(eq(schema.looks.id, lookId))
    .limit(1);
  if (!row || row.clientStylist !== stylistId) throw new UserError(`Look ${lookId} not found.`);
  return row;
}

export async function updateLook(stylistId: string, lookId: string, patch: LookPatch, actor: Actor) {
  const { look, plan } = await lookForStylist(stylistId, lookId);
  if (plan.status !== "draft") {
    throw new UserError(
      `This look belongs to version ${plan.version}, which is ${plan.status}. Only drafts can be changed. Call create_revision first to get a new draft and its look ids.`,
    );
  }
  const set: Partial<typeof schema.looks.$inferInsert> = {};
  if (patch.title !== undefined) set.title = patch.title.trim();
  if (patch.colours !== undefined) set.colours = patch.colours;
  if (patch.fabric !== undefined) set.fabric = patch.fabric;
  if (patch.styling_note !== undefined) set.stylingNote = patch.styling_note;
  if (patch.function !== undefined) {
    const fns = await getFunctions(plan.clientId);
    set.functionId = resolveFunction(fns, patch.function).id;
  }
  // A changed look needs the client's fresh decision.
  set.clientDecision = "pending";
  set.clientComment = null;
  if (Object.keys(set).length) await db.update(schema.looks).set(set).where(eq(schema.looks.id, lookId));
  if (patch.items !== undefined) {
    await db.delete(schema.lookItems).where(eq(schema.lookItems.lookId, lookId));
    await insertItems(lookId, patch.items);
  }
  await log(plan.id, actor, "edited_look", {
    look: patch.title ?? look.title,
    fields: Object.keys(patch),
    previous_comment: look.clientComment,
  });
  return budgetResult(stylistId, plan.id);
}

export async function addLook(stylistId: string, planId: string, input: LookInput, actor: Actor) {
  const p = await getPlanForStylist(stylistId, planId);
  if (!p) throw new UserError("Plan not found.");
  if (p.plan.status !== "draft") throw new UserError("Only drafts can be changed.");
  const fn = resolveFunction(p.client.functions, input.function);
  const [row] = await db
    .insert(schema.looks)
    .values({
      planId,
      functionId: fn.id,
      title: input.title.trim(),
      colours: input.colours ?? [],
      fabric: input.fabric ?? "",
      stylingNote: input.styling_note ?? "",
      position: p.looks.length,
    })
    .returning();
  await insertItems(row.id, input.items);
  await log(planId, actor, "added_look", { look: input.title });
  return row.id;
}

export async function deleteLook(stylistId: string, lookId: string, actor: Actor) {
  const { look, plan } = await lookForStylist(stylistId, lookId);
  if (plan.status !== "draft") throw new UserError("Only drafts can be changed.");
  await db.delete(schema.looks).where(eq(schema.looks.id, lookId));
  await log(plan.id, actor, "deleted_look", { look: look.title });
  return plan.id;
}

export async function setLookPhoto(stylistId: string, lookId: string, photoId: string | null) {
  const { look, plan } = await lookForStylist(stylistId, lookId);
  if (plan.status !== "draft") throw new UserError("Only drafts can be changed.");
  await db.update(schema.looks).set({ photoId }).where(eq(schema.looks.id, lookId));
  await log(plan.id, "stylist", photoId ? "added_photo" : "removed_photo", { look: look.title });
  return plan.id;
}

/** Publishing is only ever done by the stylist in the web app — never through MCP. */
export async function publishPlan(stylistId: string, planId: string) {
  const p = await getPlanForStylist(stylistId, planId);
  if (!p) throw new UserError("Plan not found.");
  if (p.plan.status !== "draft") throw new UserError("Only a draft can be published.");
  if (p.looks.length === 0) throw new UserError("Add at least one look before publishing.");
  await db
    .update(schema.plans)
    .set({ status: "superseded" })
    .where(and(eq(schema.plans.clientId, p.plan.clientId), eq(schema.plans.status, "published")));
  await db.update(schema.plans).set({ status: "published", publishedAt: new Date() }).where(eq(schema.plans.id, planId));
  await log(planId, "stylist", "published", { version: p.plan.version });
}

export async function discardDraft(stylistId: string, planId: string) {
  const p = await getPlanForStylist(stylistId, planId);
  if (!p) throw new UserError("Plan not found.");
  if (p.plan.status !== "draft") throw new UserError("Only a draft can be discarded.");
  await db.delete(schema.plans).where(eq(schema.plans.id, planId));
  return p.plan.clientId;
}

// ---------- Client side ----------

export async function getClientRecordForUser(userId: string) {
  const [c] = await db
    .select({ client: schema.clients, stylistName: schema.users.name, stylistId: schema.stylists.id })
    .from(schema.clients)
    .innerJoin(schema.stylists, eq(schema.stylists.id, schema.clients.stylistId))
    .innerJoin(schema.users, eq(schema.users.id, schema.stylists.userId))
    .where(eq(schema.clients.userId, userId))
    .orderBy(desc(schema.clients.createdAt))
    .limit(1);
  return c ?? null;
}

/** The plan a client can see: the latest published or approved version. Drafts are never returned. */
export async function getVisiblePlanForClient(clientId: string) {
  const [plan] = await db
    .select()
    .from(schema.plans)
    .where(and(eq(schema.plans.clientId, clientId), inArray(schema.plans.status, ["published", "approved"])))
    .orderBy(desc(schema.plans.version))
    .limit(1);
  if (!plan) return null;
  return { plan, looks: await getLooks(plan.id) };
}

async function lookForClientUser(userId: string, lookId: string) {
  if (!isUuid(lookId)) throw new UserError("Look not found.");
  const [row] = await db
    .select({ look: schema.looks, plan: schema.plans, clientUser: schema.clients.userId })
    .from(schema.looks)
    .innerJoin(schema.plans, eq(schema.plans.id, schema.looks.planId))
    .innerJoin(schema.clients, eq(schema.clients.id, schema.plans.clientId))
    .where(eq(schema.looks.id, lookId))
    .limit(1);
  if (!row || row.clientUser !== userId) throw new UserError("Look not found.");
  if (row.plan.status !== "published") throw new UserError("This plan can no longer be changed.");
  return row;
}

export async function setClientDecision(userId: string, lookId: string, decision: "approved" | "rejected", comment: string | null) {
  const { look, plan } = await lookForClientUser(userId, lookId);
  await db
    .update(schema.looks)
    .set({ clientDecision: decision, clientComment: comment?.trim() ? comment.trim() : null })
    .where(eq(schema.looks.id, lookId));
  await log(plan.id, "client", decision === "approved" ? "approved_look" : "rejected_look", { look: look.title, comment });
}

export async function confirmPlan(userId: string, planId: string) {
  if (!isUuid(planId)) throw new UserError("Plan not found.");
  const [row] = await db
    .select({ plan: schema.plans, clientUser: schema.clients.userId })
    .from(schema.plans)
    .innerJoin(schema.clients, eq(schema.clients.id, schema.plans.clientId))
    .where(eq(schema.plans.id, planId))
    .limit(1);
  if (!row || row.clientUser !== userId) throw new UserError("Plan not found.");
  if (row.plan.status !== "published") throw new UserError("Only a published plan can be confirmed.");
  const lks = await getLooks(planId);
  if (lks.length === 0 || lks.some((l) => l.clientDecision !== "approved")) {
    throw new UserError("Approve every look before confirming the plan.");
  }
  await db.update(schema.plans).set({ status: "approved", approvedAt: new Date() }).where(eq(schema.plans.id, planId));
  await log(planId, "client", "confirmed_plan", { version: row.plan.version });
}

// ---------- Utils ----------

export function isUuid(v: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}
