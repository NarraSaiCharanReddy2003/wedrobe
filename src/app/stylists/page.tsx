import Link from "next/link";
import { and, asc, desc, eq, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { formatINR } from "@/lib/budget";

export const metadata = { title: "Find a wedding stylist" };

type SP = { city?: string; speciality?: string; maxPrice?: string; sort?: string };

export default async function StylistsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const cities = await db.selectDistinct({ city: schema.stylists.city }).from(schema.stylists).orderBy(asc(schema.stylists.city));

  // Filtering and sorting are plain database queries — no AI ranking.
  const where = [];
  if (sp.city) where.push(eq(schema.stylists.city, sp.city));
  if (sp.speciality) where.push(sql`lower(${sp.speciality}) = any(select lower(s) from unnest(${schema.stylists.specialities}) s)`);
  const maxPrice = Number(sp.maxPrice);
  if (sp.maxPrice && Number.isFinite(maxPrice)) where.push(lte(schema.stylists.priceMin, maxPrice));
  const order =
    sp.sort === "price"
      ? [asc(schema.stylists.priceMin)]
      : sp.sort === "experience"
        ? [desc(schema.stylists.weddingsDone)]
        : [desc(schema.stylists.rating), desc(schema.stylists.weddingsDone)];

  const rows = await db
    .select({ s: schema.stylists, name: schema.users.name })
    .from(schema.stylists)
    .innerJoin(schema.users, eq(schema.users.id, schema.stylists.userId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(...order);

  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <p className="eyebrow">Directory</p>
      <h1 className="mt-3 text-5xl font-semibold">Find your wedding stylist</h1>
      <p className="mt-2 text-muted">Pick a stylist, send your wedding details once, and get one plan for every function.</p>

      <form className="card mt-8 grid gap-3 p-4 sm:grid-cols-5" method="get">
        <select name="city" defaultValue={sp.city ?? ""} className="input">
          <option value="">Any city</option>
          {cities.map((c) => (
            <option key={c.city}>{c.city}</option>
          ))}
        </select>
        <select name="speciality" defaultValue={sp.speciality ?? ""} className="input">
          <option value="">Any speciality</option>
          {["Menswear", "Bridal", "Sherwani", "Indo-western", "Silk", "Minimal", "Family styling"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <input name="maxPrice" type="number" min={0} step={1000} placeholder="Max fee (₹)" defaultValue={sp.maxPrice ?? ""} className="input" />
        <select name="sort" defaultValue={sp.sort ?? ""} className="input">
          <option value="">Top rated</option>
          <option value="experience">Most weddings</option>
          <option value="price">Lowest fee</option>
        </select>
        <button className="btn-primary">Show stylists</button>
      </form>

      <p className="mt-6 text-sm text-muted">
        {rows.length} stylist{rows.length === 1 ? "" : "s"}
        {(sp.city || sp.speciality || sp.maxPrice) && (
          <>
            {" · "}
            <Link href="/stylists" className="text-maroon underline">Clear filters</Link>
          </>
        )}
      </p>
      <div className="mt-4 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {rows.map(({ s, name }) => (
          <Link key={s.id} href={`/stylists/${s.id}`} className="card group flex flex-col p-6 transition hover:border-maroon/40 hover:shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-3xl font-semibold group-hover:text-maroon">{name}</h2>
                <p className="text-sm text-muted">{s.city}</p>
              </div>
              <div className="text-right">
                <div className="font-semibold text-gold">★ {s.rating}</div>
                <div className="text-xs text-muted">{s.weddingsDone} weddings</div>
              </div>
            </div>
            <p className="mt-3 line-clamp-3 text-sm text-ink/80">{s.bio}</p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {s.specialities.map((x) => (
                <span key={x} className="chip">{x}</span>
              ))}
            </div>
            <div className="mt-auto pt-5 text-sm">
              <span className="text-muted">Fee </span>
              <span className="font-medium">{formatINR(s.priceMin)} – {formatINR(s.priceMax)}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
