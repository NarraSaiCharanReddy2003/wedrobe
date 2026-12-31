import { appendFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * In local mode (`npm run local`), writes one line per MCP-related request to mcp-requests.log,
 * to help debug connections from Claude through a tunnel. Never logs keys or bodies.
 */
export async function logRequest(req: Request, status: number, note = "") {
  if (!process.env.DATABASE_URL?.startsWith("pglite:")) return;
  try {
    const url = new URL(req.url);
    const line = [
      new Date().toISOString(),
      req.method,
      url.pathname,
      url.searchParams.has("key") ? "key=yes" : "key=no",
      `status=${status}`,
      `accept="${req.headers.get("accept") ?? ""}"`,
      `ua="${(req.headers.get("user-agent") ?? "").slice(0, 80)}"`,
      note,
    ].join(" ");
    await appendFile(join(process.cwd(), "mcp-requests.log"), line + "\n");
  } catch {
    /* logging must never break a request */
  }
}
