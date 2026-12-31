import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { isUuid } from "@/lib/plans";

export const runtime = "nodejs";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return new Response("Not found", { status: 404 });
  const [p] = await db.select().from(schema.photos).where(eq(schema.photos.id, id)).limit(1);
  if (!p) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(p.data), {
    headers: {
      "content-type": p.contentType,
      // Photo ids never change content, so they can be cached for a long time.
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}
