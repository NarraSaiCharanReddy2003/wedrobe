import { logRequest } from "@/lib/request-log";

export const dynamic = "force-dynamic";

// WedRobe's MCP server uses a key in the URL, not OAuth. Clients such as Claude may first look
// for OAuth metadata here; a clear JSON 404 tells them there is none, so they connect without sign-in.
export async function GET(req: Request) {
  await logRequest(req, 404, "oauth-discovery");
  return Response.json({ error: "not_found", error_description: "This server does not use OAuth." }, { status: 404 });
}
