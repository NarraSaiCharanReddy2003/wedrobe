// End-to-end check of the MCP server, using the official MCP client (the same protocol Claude uses).
//
//   MCP_URL="https://your-app.vercel.app/api/mcp?key=wr_..." npm run test:mcp
//
// Read-only by default. Add --write to also create a draft plan for the first client
// that has no plan yet (it never publishes anything).

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

type ToolResult = { content: { type: string; text?: string }[]; isError?: boolean };

async function main() {
  const url = process.env.MCP_URL;
  if (!url) {
    console.error('Set MCP_URL, e.g. MCP_URL="http://localhost:3000/api/mcp?key=wr_..."');
    process.exit(1);
  }
  const write = process.argv.includes("--write");
  const client = new Client({ name: "wedrobe-test", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(new URL(url)));
  console.log("✔ Connected:", client.getServerVersion());

  const { tools } = await client.listTools();
  console.log("✔ Tools:", tools.map((t) => t.name).join(", "));

  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const r = (await client.callTool({ name, arguments: args })) as ToolResult;
    const text = r.content.map((c) => c.text ?? "").join("\n");
    if (r.isError) throw new Error(`${name} failed: ${text}`);
    return JSON.parse(text);
  };

  const clients = await call("list_my_clients");
  console.log(`✔ list_my_clients → ${clients.length} clients:`, clients.map((c: { name: string; status: string }) => `${c.name} (${c.status})`).join(", "));
  const target = clients.find((c: { status: string; latest_plan: unknown }) => c.status === "accepted" && !c.latest_plan);
  if (!target) {
    console.log("• No accepted client without a plan; skipping write test.");
  } else {
    const profile = await call("get_client_profile", { client_id: target.client_id });
    console.log(`✔ get_client_profile → ${profile.name}, ${profile.functions.length} functions, budget ₹${profile.total_budget_inr}`);
    if (write) {
      const looks = profile.functions.map((f: { name: string; budget_inr: number }) => ({
        function: f.name,
        title: `Test look for ${f.name}`,
        colours: ["ivory", "gold"],
        items: [
          { name: "Outfit", price: Math.floor(f.budget_inr * 0.6) },
          { name: "Footwear", price: Math.floor(f.budget_inr * 0.2) },
        ],
      }));
      const draft = await call("save_plan_draft", { client_id: target.client_id, summary: "Automated test draft", looks });
      console.log(`✔ save_plan_draft → v${draft.version} ${draft.status}, total ₹${draft.wedding_total_inr}, warnings: ${draft.warnings.length}`);
      console.log("  Review:", draft.review_link);
    }
  }

  const withPublished = clients.find((c: { latest_plan: { status: string } | null }) => c.latest_plan?.status === "published");
  if (withPublished) {
    const fb = await call("get_feedback", { client_id: withPublished.client_id });
    console.log(`✔ get_feedback → ${withPublished.name} v${fb.version}: ${fb.counts.approved} approved, ${fb.counts.rejected} rejected, ${fb.counts.pending} pending`);
  }

  await client.close();
  console.log("✔ MCP server works.");
}

main().catch((e) => {
  console.error("✖", e.message ?? e);
  process.exit(1);
});
