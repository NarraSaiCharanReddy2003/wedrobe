import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { formatINR } from "@/lib/budget";
import { isUuid } from "@/lib/plans";

export default async function StylistProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [row] = await db
    .select({ s: schema.stylists, name: schema.users.name })
    .from(schema.stylists)
    .innerJoin(schema.users, eq(schema.users.id, schema.stylists.userId))
    .where(eq(schema.stylists.id, id))
    .limit(1);
  if (!row) notFound();
  const { s, name } = row;
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <Link href="/stylists" className="text-sm text-muted hover:text-maroon">← All stylists</Link>
      <div className="card mt-4 p-8">
        <p className="eyebrow">{s.city} · Wedding stylist</p>
        <h1 className="mt-2 text-5xl font-semibold">{name}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
          <span className="font-semibold text-gold">★ {s.rating}</span>
          <span className="text-muted">{s.weddingsDone} weddings styled</span>
          <span className="text-muted">Fee {formatINR(s.priceMin)} – {formatINR(s.priceMax)}</span>
        </div>
        <p className="mt-6 leading-relaxed">{s.bio}</p>
        <div className="mt-5 flex flex-wrap gap-1.5">
          {s.specialities.map((x) => (
            <span key={x} className="chip">{x}</span>
          ))}
        </div>
        <div className="mt-8 rounded-2xl bg-blush p-5">
          <h2 className="text-2xl font-semibold">How it works</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-ink/85">
            <li>Send your functions, dates, budget and preferences once.</li>
            <li>{name.split(" ")[0]} prepares a wardrobe plan for every function, within your budget.</li>
            <li>Approve each look or ask for changes, right here in WedRobe.</li>
          </ol>
        </div>
        <Link href={`/request/${s.id}`} className="btn-primary mt-8 w-full sm:w-auto">
          Request {name.split(" ")[0]} for my wedding
        </Link>
      </div>
    </div>
  );
}
