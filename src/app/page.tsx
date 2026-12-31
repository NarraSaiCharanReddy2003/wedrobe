import Link from "next/link";

const steps = [
  {
    n: "01",
    title: "The client sends one request",
    body: "Functions, dates, total budget, sizes and the colours they love or avoid, saved once in WedRobe.",
  },
  {
    n: "02",
    title: "The stylist's own Claude drafts the plan",
    body: "“Draft a wardrobe plan for Amrut.” Claude reads the saved profile and writes every look, with prices, straight into WedRobe.",
  },
  {
    n: "03",
    title: "The stylist reviews and publishes",
    body: "Edit any line, add photos, then publish. Clients never see a draft.",
  },
  {
    n: "04",
    title: "The client approves, look by look",
    body: "One tap to approve, a comment to ask for changes. Claude reads the feedback and drafts the revision.",
  },
];

export default function Home() {
  return (
    <div>
      <section className="mx-auto max-w-6xl px-5 pb-16 pt-16 sm:pt-24">
        <p className="eyebrow">For wedding stylists and their clients</p>
        <h1 className="mt-4 max-w-3xl text-5xl font-semibold leading-[1.05] sm:text-7xl">
          Every function, every look, one wardrobe plan.
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">
          Stylists plan outfits with their own Claude. WedRobe keeps each client&apos;s plan live, tracks the budget for every
          function, and collects approvals, with no more WhatsApp threads and PDFs.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/signup" className="btn-primary">I&apos;m a stylist</Link>
          <Link href="/stylists" className="btn-secondary">I&apos;m getting married</Link>
        </div>
      </section>

      <section className="border-y border-line bg-paper">
        <div className="mx-auto grid max-w-6xl gap-px px-5 py-14 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s) => (
            <div key={s.n} className="p-5">
              <div className="font-display text-3xl text-gold">{s.n}</div>
              <h3 className="mt-3 text-2xl font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-5 py-16 md:grid-cols-3">
        <div className="card p-6">
          <h3 className="text-2xl font-semibold">Remembers every client</h3>
          <p className="mt-2 text-sm text-muted">
            Sizes, preferences, budgets and every version of every plan, kept after the chat ends.
          </p>
        </div>
        <div className="card p-6">
          <h3 className="text-2xl font-semibold">Budget per function</h3>
          <p className="mt-2 text-sm text-muted">
            Totals, what&apos;s left and over-budget warnings for Haldi through Reception, calculated as you edit.
          </p>
        </div>
        <div className="card p-6">
          <h3 className="text-2xl font-semibold">Bring your own Claude</h3>
          <p className="mt-2 text-sm text-muted">
            Connect your Claude in one step. WedRobe has no AI inside, so it stays simple and affordable.
          </p>
        </div>
      </section>
    </div>
  );
}
