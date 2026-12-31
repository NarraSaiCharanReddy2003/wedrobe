// Demo data for WedRobe. Loaded automatically on the first deploy (when the database is empty).

import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "../src/db/schema";
import { defaultSplit } from "../src/lib/budget";
import { createHash } from "node:crypto";

type DB = PostgresJsDatabase<typeof schema>;

const sha = (v: string) => createHash("sha256").update(v).digest("hex");
const unusablePassword = () => bcrypt.hashSync(randomBytes(24).toString("hex"), 10);
const unusableKey = () => sha("unused_" + randomBytes(24).toString("hex"));

export const DEMO_STYLIST_EMAIL = "charan@wedrobe.demo";
export const DEMO_CLIENT_EMAIL = "amrut@wedrobe.demo";

export async function seed(db: DB, demoPassword: string) {
  const pw = bcrypt.hashSync(demoPassword, 10);

  // ---- Stylists (Charan is the demo login; the others fill the directory) ----
  const stylistRows: {
    name: string;
    email: string;
    city: string;
    specialities: string[];
    priceMin: number;
    priceMax: number;
    rating: string;
    weddingsDone: number;
    bio: string;
    demo?: boolean;
  }[] = [
    {
      name: "Charan Rao",
      email: DEMO_STYLIST_EMAIL,
      city: "Hyderabad",
      specialities: ["Wedding", "Menswear", "Indo-western"],
      priceMin: 15000,
      priceMax: 40000,
      rating: "4.9",
      weddingsDone: 86,
      bio: "Groom styling for every function, from Haldi to Reception. Clean silhouettes, rich fabrics, and outfits planned to your budget.",
      demo: true,
    },
    { name: "Meera Iyer", email: "meera@wedrobe.demo", city: "Chennai", specialities: ["Wedding", "Bridal", "Silk"], priceMin: 20000, priceMax: 60000, rating: "4.8", weddingsDone: 112, bio: "Kanjivaram-first bridal styling with modern accessories." },
    { name: "Arjun Malhotra", email: "arjun@wedrobe.demo", city: "Delhi", specialities: ["Wedding", "Menswear", "Sherwani"], priceMin: 25000, priceMax: 80000, rating: "4.7", weddingsDone: 140, bio: "Statement sherwanis and royal Rajasthani looks for grooms." },
    { name: "Sana Qureshi", email: "sana@wedrobe.demo", city: "Mumbai", specialities: ["Wedding", "Bridal", "Indo-western"], priceMin: 18000, priceMax: 50000, rating: "4.8", weddingsDone: 74, bio: "Light, wearable bridal looks for multi-day celebrations." },
    { name: "Vikram Shetty", email: "vikram@wedrobe.demo", city: "Bengaluru", specialities: ["Wedding", "Menswear", "Minimal"], priceMin: 12000, priceMax: 30000, rating: "4.6", weddingsDone: 58, bio: "Minimal, comfortable groom styling for South Indian weddings." },
    { name: "Priya Nair", email: "priya@wedrobe.demo", city: "Hyderabad", specialities: ["Wedding", "Bridal", "Family styling"], priceMin: 15000, priceMax: 45000, rating: "4.7", weddingsDone: 91, bio: "Coordinated looks for the couple and both families." },
  ];

  let charanId = "";
  for (const s of stylistRows) {
    const [u] = await db
      .insert(schema.users)
      .values({ email: s.email, name: s.name, role: "stylist", passwordHash: s.demo ? pw : unusablePassword() })
      .returning();
    const [st] = await db
      .insert(schema.stylists)
      .values({
        userId: u.id,
        city: s.city,
        specialities: s.specialities,
        priceMin: s.priceMin,
        priceMax: s.priceMax,
        rating: s.rating,
        weddingsDone: s.weddingsDone,
        bio: s.bio,
        mcpKeyHash: unusableKey(), // the stylist generates a real MCP link in Settings
      })
      .returning();
    if (s.demo) charanId = st.id;
  }

  // ---- Clients of Charan ----
  async function addClient(opts: {
    name: string;
    email: string;
    password: string;
    status: "requested" | "accepted";
    totalBudget: number;
    heightCm: number;
    chestIn: number;
    waistIn: number;
    fit: string;
    like: string[];
    avoid: string[];
    note: string;
    functions: { name: string; date: string; budget?: number }[];
  }) {
    const [u] = await db.insert(schema.users).values({ email: opts.email, name: opts.name, role: "client", passwordHash: opts.password }).returning();
    const [c] = await db
      .insert(schema.clients)
      .values({
        userId: u.id,
        stylistId: charanId,
        status: opts.status,
        heightCm: opts.heightCm,
        chestIn: opts.chestIn,
        waistIn: opts.waistIn,
        fitPreference: opts.fit,
        coloursLike: opts.like,
        coloursAvoid: opts.avoid,
        styleNote: opts.note,
        totalBudget: opts.totalBudget,
      })
      .returning();
    const split = defaultSplit(opts.totalBudget, opts.functions.length);
    const fns = await db
      .insert(schema.functions)
      .values(
        opts.functions.map((f, i) => ({
          clientId: c.id,
          name: f.name,
          eventDate: f.date,
          budget: opts.status === "accepted" ? (f.budget ?? split[i]) : 0,
        })),
      )
      .returning();
    return { client: c, fns };
  }

  // Amrut: the main demo client. Accepted, no plan yet — the demo starts by asking Claude to draft one.
  await addClient({
    name: "Amrut Reddy",
    email: DEMO_CLIENT_EMAIL,
    password: pw,
    status: "accepted",
    totalBudget: 200000,
    heightCm: 178,
    chestIn: 40,
    waistIn: 33,
    fit: "Slim fit",
    like: ["ivory", "pastel green", "midnight blue", "gold"],
    avoid: ["bright red", "neon"],
    note: "Prefers elegant over loud. Comfortable for long ceremonies. Wedding is a traditional Telugu ceremony; reception is in a hotel ballroom.",
    functions: [
      { name: "Engagement", date: "2027-02-06", budget: 30000 },
      { name: "Haldi", date: "2027-02-12", budget: 15000 },
      { name: "Mehendi", date: "2027-02-12", budget: 20000 },
      { name: "Sangeet", date: "2027-02-13", budget: 35000 },
      { name: "Wedding", date: "2027-02-14", budget: 60000 },
      { name: "Reception", date: "2027-02-15", budget: 40000 },
    ],
  });

  // Rahul: shows a plan that is already published, with feedback.
  const rahul = await addClient({
    name: "Rahul Verma",
    email: "rahul@wedrobe.demo",
    password: unusablePassword(),
    status: "accepted",
    totalBudget: 120000,
    heightCm: 172,
    chestIn: 38,
    waistIn: 32,
    fit: "Regular fit",
    like: ["beige", "maroon", "olive"],
    avoid: ["black"],
    note: "North Indian wedding in Jaipur. Loves textures, not too much shine.",
    functions: [
      { name: "Haldi", date: "2027-03-04", budget: 15000 },
      { name: "Sangeet", date: "2027-03-05", budget: 35000 },
      { name: "Wedding", date: "2027-03-06", budget: 70000 },
    ],
  });
  const [rp] = await db
    .insert(schema.plans)
    .values({
      clientId: rahul.client.id,
      version: 1,
      status: "published",
      createdBy: "claude",
      summary: "Earthy, textured looks that build up to a maroon-and-gold wedding outfit.",
      publishedAt: new Date(),
    })
    .returning();
  const fnId = (name: string) => rahul.fns.find((f) => f.name === name)!.id;
  const rahulLooks = [
    {
      fn: "Haldi",
      title: "Mustard linen kurta with white pyjama",
      colours: ["mustard", "white"],
      fabric: "Linen kurta, cotton pyjama",
      note: "Breathable and easy to wash after the haldi.",
      decision: "approved" as const,
      comment: null,
      items: [
        { name: "Kurta", price: 6500 },
        { name: "Pyjama", price: 2000 },
        { name: "Kolhapuri chappals", price: 3000 },
      ],
    },
    {
      fn: "Sangeet",
      title: "Olive velvet bandhgala",
      colours: ["olive", "gold"],
      fabric: "Velvet",
      note: "Rich texture for an evening event, without heavy shine.",
      decision: "rejected" as const,
      comment: "Velvet will be too hot in March. Can we try something lighter?",
      items: [
        { name: "Bandhgala", price: 22000 },
        { name: "Trousers", price: 5000 },
        { name: "Loafers", price: 6000 },
      ],
    },
    {
      fn: "Wedding",
      title: "Maroon raw-silk sherwani with gold safa",
      colours: ["maroon", "gold", "beige"],
      fabric: "Raw silk with zardozi",
      note: "Classic Jaipur wedding look; beige churidar keeps it from feeling heavy.",
      decision: "pending" as const,
      comment: null,
      items: [
        { name: "Sherwani", price: 45000 },
        { name: "Churidar", price: 4000 },
        { name: "Safa", price: 6000 },
        { name: "Mojaris", price: 7000 },
      ],
    },
  ];
  for (let i = 0; i < rahulLooks.length; i++) {
    const l = rahulLooks[i];
    const [row] = await db
      .insert(schema.looks)
      .values({
        planId: rp.id,
        functionId: fnId(l.fn),
        title: l.title,
        colours: l.colours,
        fabric: l.fabric,
        stylingNote: l.note,
        clientDecision: l.decision,
        clientComment: l.comment,
        position: i,
      })
      .returning();
    await db.insert(schema.lookItems).values(l.items.map((it, j) => ({ lookId: row.id, name: it.name, price: it.price, position: j })));
  }
  await db.insert(schema.activityLog).values([
    { planId: rp.id, actor: "claude", action: "created_draft", detail: { version: 1, looks: 3 } },
    { planId: rp.id, actor: "stylist", action: "published", detail: { version: 1 } },
    { planId: rp.id, actor: "client", action: "approved_look", detail: { look: rahulLooks[0].title } },
    { planId: rp.id, actor: "client", action: "rejected_look", detail: { look: rahulLooks[1].title, comment: rahulLooks[1].comment } },
  ]);

  // Karthik: a new request waiting to be accepted.
  await addClient({
    name: "Karthik Menon",
    email: "karthik@wedrobe.demo",
    password: unusablePassword(),
    status: "requested",
    totalBudget: 90000,
    heightCm: 175,
    chestIn: 39,
    waistIn: 34,
    fit: "Relaxed fit",
    like: ["cream", "gold", "teal"],
    avoid: ["purple"],
    note: "Kerala Hindu wedding, mundu for the main ceremony.",
    functions: [
      { name: "Engagement", date: "2027-04-10" },
      { name: "Wedding", date: "2027-04-18" },
      { name: "Reception", date: "2027-04-19" },
    ],
  });
}

export async function isEmpty(db: DB) {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.users);
  return (r?.n ?? 0) === 0;
}
