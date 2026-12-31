import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { buildMcpServer } from "@/lib/mcp";
import { getStylistByMcpKey } from "@/lib/plans";
import { logRequest } from "@/lib/request-log";
import { appUrlFromRequest } from "@/lib/url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

function keyFrom(req: Request) {
  const url = new URL(req.url);
  const q = url.searchParams.get("key");
  if (q) return q;
  const auth = req.headers.get("authorization") ?? "";
  return auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
}

function jsonError(status: number, code: number, message: string, headers: Record<string, string> = {}) {
  return Response.json({ jsonrpc: "2.0", error: { code, message }, id: null }, { status, headers });
}

export async function POST(req: Request) {
  const started = Date.now();
  const stylist = await getStylistByMcpKey(keyFrom(req));
  if (!stylist) {
    await logRequest(req, 403, "bad-key");
    return jsonError(403, -32001, "Invalid or missing WedRobe key. Copy your MCP link again from WedRobe → Settings.");
  }

  // The SDK insists that clients accept both JSON and event streams. Some clients send only one,
  // so normalise the header; this server always answers with plain JSON.
  const headers = new Headers(req.headers);
  headers.set("accept", "application/json, text/event-stream");
  if (!headers.get("content-type")?.includes("application/json")) headers.set("content-type", "application/json");
  const body = await req.text();
  const normalised = new Request(req.url, { method: "POST", headers, body });

  // Stateless: a fresh server and transport per request, which suits serverless hosting.
  const server = buildMcpServer(stylist, appUrlFromRequest(req));
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    const res = await transport.handleRequest(normalised);
    let note = "";
    try {
      const msg = JSON.parse(body) as { method?: string; params?: { protocolVersion?: string } };
      note = `rpc=${msg.method ?? "batch"}${msg.params?.protocolVersion ? ` asked=${msg.params.protocolVersion}` : ""}`;
    } catch {
      note = "rpc=unparsed";
    }
    if (res.status >= 400) {
      const text = await res.clone().text();
      note += ` error=${text.slice(0, 160).replace(/\s+/g, " ")}`;
    }
    await logRequest(req, res.status, `${note} ms=${Date.now() - started}`);
    return res;
  } finally {
    // JSON responses are fully built by now, so it is safe to close.
    void server.close();
  }
}

// This server is stateless: it has no event stream to open (GET) and no session to end (DELETE).
// The MCP spec says to answer those with 405, so clients fall back to plain POST requests.
async function methodNotAllowed(req: Request) {
  await logRequest(req, 405);
  return jsonError(405, -32000, "Method not allowed. Send MCP messages with POST.", { Allow: "POST" });
}

export { methodNotAllowed as GET, methodNotAllowed as DELETE };
