import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { isUuid } from "@/lib/plans";
import { RequestForm } from "./RequestForm";

export const metadata = { title: "Request a stylist" };

export default async function RequestPage({ params }: { params: Promise<{ stylistId: string }> }) {
  const { stylistId } = await params;
  if (!isUuid(stylistId)) notFound();
  const [row] = await db
    .select({ id: schema.stylists.id, name: schema.users.name })
    .from(schema.stylists)
    .innerJoin(schema.users, eq(schema.users.id, schema.stylists.userId))
    .where(eq(schema.stylists.id, stylistId))
    .limit(1);
  if (!row) notFound();
  const user = await getCurrentUser();

  return (
    <div className="mx-auto max-w-2xl px-5 py-12">
      <Link href={`/stylists/${row.id}`} className="text-sm text-muted hover:text-maroon">← {row.name}</Link>
      <h1 className="mt-3 text-5xl font-semibold">Tell {row.name.split(" ")[0]} about your wedding</h1>
      <p className="mt-2 text-muted">You fill this in once. Your stylist uses it to plan every outfit.</p>
      {user?.role === "stylist" ? (
        <p className="card mt-8 p-6 text-sm">You are logged in as a stylist. Log out to request a stylist as a client.</p>
      ) : (
        <RequestForm stylistId={row.id} loggedIn={!!user} />
      )}
    </div>
  );
}
