// WedRobe's MCP server. Claude (on the stylist's own plan) calls these tools.
// The app itself contains no AI: these tools only read and write the database.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  UserError,
  clientProfileForClaude,
  createRevision,
  feedbackForClaude,
  listClientsForStylist,
  savePlanDraft,
  updateLook,
} from "./plans";

type Stylist = { id: string; name: string };

const itemSchema = z.object({
  name: z.string().min(1).max(80).describe('Garment or accessory, e.g. "Blazer", "Trousers", "Mojaris", "Safa"'),
  price: z.number().int().min(0).max(10_000_000).describe("Price in whole Indian rupees (INR), e.g. 18000"),
  colour: z.string().max(40).optional().describe("Colour of this item"),
  notes: z.string().max(300).optional().describe("Optional note, e.g. where to source it"),
});

const lookSchema = z.object({
  function: z.string().min(1).describe('Must exactly match one of the client\'s function names from get_client_profile, e.g. "Haldi"'),
  title: z.string().min(1).max(120).describe('Short name of the look, e.g. "Ivory bandhgala with gold buttons"'),
  colours: z.array(z.string().max(40)).max(6).optional().describe("Main colours of the look, used for colour swatches"),
  fabric: z.string().max(200).optional(),
  styling_note: z.string().max(1000).optional().describe("Why this look suits the client and how to wear it"),
  items: z.array(itemSchema).min(1).max(12),
});

function ok(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

function fail(err: unknown) {
  const message =
    err instanceof UserError ? err.message : "Something went wrong in WedRobe. Please try again in a moment.";
  if (!(err instanceof UserError)) console.error("[mcp] tool error", err);
  return { content: [{ type: "text" as const, text: message }], isError: true };
}

async function run<T>(fn: () => Promise<T>) {
  try {
    return ok(await fn());
  } catch (e) {
    return fail(e);
  }
}

export function buildMcpServer(stylist: Stylist, appUrl: string) {
  const server = new McpServer(
    { name: "wedrobe", version: "1.0.0" },
    {
      instructions: [
        `You are helping ${stylist.name}, a wedding stylist, through WedRobe.`,
        "WedRobe stores the stylist's clients, their wedding functions and budgets, and outfit plans.",
        "Workflow: list_my_clients → get_client_profile → save_plan_draft. After the client gives feedback: get_feedback → create_revision → update_look for each rejected look.",
        "All prices are whole Indian rupees. Keep each function's looks within that function's budget; WedRobe returns totals and warnings after every write, so fix any warning before finishing.",
        "You can only create and edit drafts. The client cannot see drafts. Only the stylist can publish, by pressing Publish in WedRobe. Never claim the client has seen a draft.",
        "After saving, give the stylist the link to review the draft.",
      ].join("\n"),
    },
  );

  const planLink = (planId: string) => `${appUrl}/dashboard/plans/${planId}`;

  server.registerTool(
    "list_my_clients",
    {
      title: "List my clients",
      description:
        "Lists this stylist's clients with their status, wedding functions, total budget and latest plan. Call this first to find a client's client_id.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () =>
      run(async () => {
        const rows = await listClientsForStylist(stylist.id);
        return rows.map((r) => ({
          client_id: r.id,
          name: r.name,
          status: r.status,
          total_budget_inr: r.totalBudget,
          functions: r.functions,
          latest_plan: r.latestPlan,
          rejected_looks_waiting: r.rejectedLooks,
        }));
      }),
  );

  server.registerTool(
    "get_client_profile",
    {
      title: "Get client profile",
      description:
        "Returns a client's saved details: measurements, fit, colours they like and avoid, style note, total budget, and each wedding function with its date and budget. Always call this before drafting a plan.",
      inputSchema: { client_id: z.string().describe("client_id from list_my_clients") },
      annotations: { readOnlyHint: true },
    },
    async ({ client_id }) => run(() => clientProfileForClaude(stylist.id, client_id)),
  );

  server.registerTool(
    "get_feedback",
    {
      title: "Get client feedback",
      description:
        "Returns the client's decision (approved, rejected or pending) and comment for every look in their latest published plan, or in a specific version.",
      inputSchema: {
        client_id: z.string(),
        version: z.number().int().min(1).optional().describe("Plan version; defaults to the latest published plan"),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ client_id, version }) => run(() => feedbackForClaude(stylist.id, client_id, version)),
  );

  server.registerTool(
    "save_plan_draft",
    {
      title: "Save a new draft plan",
      description:
        "Saves a NEW DRAFT wardrobe plan for a client: one or more looks per wedding function, each with items and prices in INR. The client cannot see drafts until the stylist publishes. Call get_client_profile first and keep each function within its budget. Returns per-function totals and warnings. If a draft already exists this fails unless replace_existing_draft is true.",
      inputSchema: {
        client_id: z.string(),
        summary: z.string().max(1000).optional().describe("One or two sentences on the overall direction of the plan"),
        looks: z.array(lookSchema).min(1).max(40),
        replace_existing_draft: z.boolean().optional().describe("Replace the client's existing open draft"),
      },
      annotations: { destructiveHint: false },
    },
    async (args) =>
      run(async () => {
        const r = await savePlanDraft(stylist.id, args.client_id, args, "claude");
        return { ...r, review_link: planLink(r.plan_id), next_step: "Ask the stylist to review and publish the draft in WedRobe." };
      }),
  );

  server.registerTool(
    "create_revision",
    {
      title: "Create a revision draft",
      description:
        "Copies the client's latest published plan into a new DRAFT version and returns every look with its look_id, the client's decision and comment. Use it after get_feedback, then call update_look on the rejected looks. If a draft already exists, returns that draft instead.",
      inputSchema: { client_id: z.string() },
    },
    async ({ client_id }) =>
      run(async () => {
        const r = await createRevision(stylist.id, client_id, "claude");
        return { ...r, review_link: planLink(r.plan_id) };
      }),
  );

  server.registerTool(
    "update_look",
    {
      title: "Update one look in a draft",
      description:
        "Changes one look in a DRAFT plan. Only send the fields to change. Sending items replaces all of the look's items. Published or confirmed plans cannot be changed: call create_revision first. Returns updated totals and warnings.",
      inputSchema: {
        look_id: z.string().describe("look_id from create_revision"),
        title: z.string().min(1).max(120).optional(),
        colours: z.array(z.string().max(40)).max(6).optional(),
        fabric: z.string().max(200).optional(),
        styling_note: z.string().max(1000).optional(),
        function: z.string().optional().describe("Move the look to another of the client's functions"),
        items: z.array(itemSchema).min(1).max(12).optional(),
      },
    },
    async ({ look_id, ...patch }) =>
      run(async () => {
        const r = await updateLook(stylist.id, look_id, patch, "claude");
        return { ...r, review_link: planLink(r.plan_id) };
      }),
  );

  return server;
}
