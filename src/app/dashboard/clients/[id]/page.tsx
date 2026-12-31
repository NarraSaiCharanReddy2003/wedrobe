import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStylist } from "@/lib/auth";
import { formatINR } from "@/lib/budget";
import { getClientForStylist, getPlansForClient } from "@/lib/plans";
import { Badge, formatDate } from "@/components/ui";
import { CopyButton } from "@/components/CopyButton";
import { SubmitButton } from "@/components/SubmitButton";
import { acceptRequestAction, createRevisionAction, startBlankDraftAction } from "@/app/actions/stylist";
import { BudgetEditor } from "./BudgetEditor";

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireStylist();
  const { id } = await params;
  const c = await getClientForStylist(me.stylistId, id);
  if (!c) notFound();
  const plans = await getPlansForClient(c.id);
  const draft = plans.find((p) => p.status === "draft");
  const published = plans.find((p) => p.status === "published");
  const first = c.name.split(" ")[0];

  const prompts = draft
    ? [`Open ${first}'s draft in WedRobe and make sure every function is within its budget.`]
    : published
      ? [`Check ${first}'s feedback in WedRobe and revise the looks they rejected.`]
      : [`Look at ${first}'s profile in WedRobe and draft a complete wedding wardrobe plan, one look per function, within each function's budget.`];

  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <Link href="/dashboard" className="text-sm text-muted hover:text-maroon">← All clients</Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-5xl font-semibold">{c.name}</h1>
          <p className="mt-1 text-sm text-muted">{c.email}</p>
        </div>
        <Badge status={c.status} />
      </div>

      {c.status === "requested" && (
        <form action={acceptRequestAction} className="card mt-6 flex items-center justify-between gap-4 bg-blush p-5">
          <input type="hidden" name="clientId" value={c.id} />
          <p className="text-sm">{first} has asked you to style their wedding.</p>
          <SubmitButton pendingText="Accepting…">Accept request</SubmitButton>
        </form>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <section className="card p-6">
          <h2 className="text-2xl font-semibold">Profile</h2>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <Field label="Height">{c.heightCm ? `${c.heightCm} cm` : "—"}</Field>
            <Field label="Chest / waist">{c.chestIn || c.waistIn ? `${c.chestIn ?? "—"}″ / ${c.waistIn ?? "—"}″` : "—"}</Field>
            <Field label="Fit">{c.fitPreference || "—"}</Field>
            <Field label="Total budget">{formatINR(c.totalBudget)}</Field>
            <Field label="Loves">{c.coloursLike.join(", ") || "—"}</Field>
            <Field label="Avoid">{c.coloursAvoid.join(", ") || "—"}</Field>
          </dl>
          {c.styleNote && <p className="mt-4 rounded-xl bg-ivory p-3 text-sm leading-relaxed">{c.styleNote}</p>}
        </section>

        <section className="card p-6">
          <h2 className="text-2xl font-semibold">Budget per function</h2>
          <p className="mt-1 text-sm text-muted">Claude plans within these. Edit them any time.</p>
          <BudgetEditor
            clientId={c.id}
            totalBudget={c.totalBudget}
            functions={c.functions.map((f) => ({ id: f.id, name: f.name, date: formatDate(f.eventDate, { day: "numeric", month: "short" }), budget: f.budget }))}
          />
        </section>
      </div>

      {c.status === "accepted" && (
        <section className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="card p-6">
            <h2 className="text-2xl font-semibold">Plans</h2>
            {plans.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No plan yet. Ask Claude to draft one, or start from a blank draft.</p>
            ) : (
              <ul className="mt-4 divide-y divide-line">
                {plans.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                    <Link href={`/dashboard/plans/${p.id}`} className="font-medium hover:text-maroon">
                      Version {p.version}
                      <span className="ml-2 text-xs font-normal text-muted">
                        {p.createdBy === "claude" ? "drafted by Claude" : "started by you"} · {formatDate(p.createdAt, { day: "numeric", month: "short" })}
                      </span>
                    </Link>
                    <Badge status={p.status} />
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              {draft && <Link href={`/dashboard/plans/${draft.id}`} className="btn-primary btn-sm">Open draft v{draft.version}</Link>}
              {!draft && published && (
                <form action={createRevisionAction}>
                  <input type="hidden" name="clientId" value={c.id} />
                  <SubmitButton className="btn-secondary btn-sm" pendingText="Creating…">Start a revision myself</SubmitButton>
                </form>
              )}
              {plans.length === 0 && (
                <form action={startBlankDraftAction}>
                  <input type="hidden" name="clientId" value={c.id} />
                  <SubmitButton className="btn-secondary btn-sm" pendingText="Creating…">Start a blank draft</SubmitButton>
                </form>
              )}
            </div>
          </div>
          <div className="card bg-blush/60 p-6">
            <h2 className="text-2xl font-semibold">Ask your Claude</h2>
            <p className="mt-1 text-sm text-muted">Paste this into Claude with WedRobe connected:</p>
            {prompts.map((p) => (
              <div key={p} className="mt-3 rounded-xl border border-maroon/15 bg-paper p-3">
                <p className="text-sm italic leading-relaxed">“{p}”</p>
                <div className="mt-2"><CopyButton text={p} label="Copy prompt" /></div>
              </div>
            ))}
            <Link href="/dashboard/settings" className="mt-3 inline-block text-xs text-maroon underline">Not connected yet?</Link>
          </div>
        </section>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}
