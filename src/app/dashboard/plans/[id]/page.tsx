import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStylist } from "@/lib/auth";
import { getPlanForStylist } from "@/lib/plans";
import { LookView } from "@/components/LookView";
import { Badge, BudgetBar, DecisionBadge, formatDate, timeAgo } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { createRevisionAction, discardDraftAction } from "@/app/actions/stylist";
import { AddLookButton, LookEditor, PublishButton } from "./Editor";

const ACTOR: Record<string, string> = { claude: "Claude", stylist: "You", client: "Client" };
const ACTION: Record<string, string> = {
  created_draft: "drafted the plan",
  replaced_draft: "replaced the draft",
  created_revision: "started a revision",
  edited_look: "edited a look",
  added_look: "added a look",
  deleted_look: "deleted a look",
  added_photo: "added a photo",
  removed_photo: "removed a photo",
  published: "published",
  approved_look: "approved a look",
  rejected_look: "asked for changes",
  confirmed_plan: "confirmed the plan",
};

export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireStylist();
  const { id } = await params;
  const data = await getPlanForStylist(me.stylistId, id);
  if (!data) notFound();
  const { plan, client, looks, summary, activity } = data;
  const isDraft = plan.status === "draft";
  const fnOptions = client.functions.map((f) => f.name);

  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <Link href={`/dashboard/clients/${client.id}`} className="text-sm text-muted hover:text-maroon">← {client.name}</Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Wardrobe plan · Version {plan.version}</p>
          <h1 className="mt-1 text-5xl font-semibold">{client.name}</h1>
          <p className="mt-1 text-sm text-muted">
            {plan.createdBy === "claude" ? "Drafted by Claude" : "Started by you"} · {formatDate(plan.createdAt)}
          </p>
        </div>
        <Badge status={plan.status} />
      </div>

      <div className="sticky top-16 z-20 -mx-5 mt-6 border-y border-line bg-ivory/95 px-5 py-3 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm">
            {isDraft && <>This is a <b>draft</b>. {client.name.split(" ")[0]} can&apos;t see it until you publish.</>}
            {plan.status === "published" && <>{client.name.split(" ")[0]} can see this version and is reviewing it.</>}
            {plan.status === "superseded" && <>An older version. Your client sees the newer one.</>}
            {plan.status === "approved" && <>{client.name.split(" ")[0]} confirmed this plan. It is locked.</>}
          </p>
          <div className="flex flex-wrap gap-2">
            {isDraft && (
              <>
                <form action={discardDraftAction}>
                  <input type="hidden" name="planId" value={plan.id} />
                  <SubmitButton className="btn-ghost btn-sm" confirm="Discard this draft? This cannot be undone." pendingText="…">
                    Discard draft
                  </SubmitButton>
                </form>
                <PublishButton planId={plan.id} warnings={summary.warnings} clientName={client.name.split(" ")[0]} />
              </>
            )}
            {plan.status === "published" && (
              <form action={createRevisionAction}>
                <input type="hidden" name="clientId" value={client.id} />
                <SubmitButton className="btn-secondary btn-sm" pendingText="Creating…">Start a revision</SubmitButton>
              </form>
            )}
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          <div className="card p-5">
            <div className="grid gap-5 sm:grid-cols-[1fr_260px] sm:items-center">
              <div>
                <h2 className="text-2xl font-semibold">Whole wedding</h2>
                {plan.summary && <p className="mt-1 text-sm leading-relaxed text-ink/80">{plan.summary}</p>}
                <p className="mt-2 text-xs text-muted">
                  {summary.approvedLooks} of {summary.totalLooks} looks approved by the client
                </p>
              </div>
              <BudgetBar total={summary.grandTotal} budget={client.totalBudget} />
            </div>
            {summary.warnings.length > 0 && (
              <ul className="mt-4 space-y-1 rounded-xl bg-rose-soft p-3 text-sm text-rose">
                {summary.warnings.map((w) => (
                  <li key={w}>⚠ {w}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-10 space-y-12">
            {client.functions.map((f) => {
              const fl = looks.filter((l) => l.functionId === f.id);
              const ft = summary.perFunction.find((x) => x.functionId === f.id)!;
              return (
                <section key={f.id}>
                  <div className="mb-4 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-3">
                    <div>
                      <p className="eyebrow">{formatDate(f.eventDate, { weekday: "short", day: "numeric", month: "short" })}</p>
                      <h2 className="text-4xl font-semibold">{f.name}</h2>
                    </div>
                    <BudgetBar total={ft.total} budget={ft.budget} compact />
                  </div>
                  <div className="space-y-5">
                    {fl.length === 0 && <p className="text-sm text-muted">No look yet.</p>}
                    {fl.map((l) =>
                      isDraft ? (
                        <LookEditor
                          key={l.id}
                          planId={plan.id}
                          functions={fnOptions}
                          look={{
                            id: l.id,
                            function: f.name,
                            title: l.title,
                            colours: l.colours,
                            fabric: l.fabric,
                            stylingNote: l.stylingNote,
                            photoId: l.photoId,
                            decision: l.clientDecision,
                            comment: l.clientComment,
                            items: l.items.map((i) => ({ name: i.name, price: i.price, colour: i.colour ?? "" })),
                          }}
                        />
                      ) : (
                        <LookView
                          key={l.id}
                          look={l}
                          footer={
                            <div className="border-t border-line pt-3">
                              <DecisionBadge decision={l.clientDecision} />
                              {l.clientComment && <p className="mt-2 text-sm text-rose">“{l.clientComment}”</p>}
                            </div>
                          }
                        />
                      ),
                    )}
                    {isDraft && <AddLookButton planId={plan.id} fn={f.name} />}
                  </div>
                </section>
              );
            })}
          </div>
        </div>

        <aside className="lg:sticky lg:top-36 lg:self-start">
          <div className="card p-5">
            <h2 className="text-xl font-semibold">Activity</h2>
            <ul className="mt-3 space-y-3">
              {activity.length === 0 && <li className="text-sm text-muted">Nothing yet.</li>}
              {activity.map((a) => (
                <li key={a.id} className="text-sm">
                  <span
                    className={`mr-1.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                      a.actor === "claude" ? "bg-gold/15 text-gold" : a.actor === "client" ? "bg-blush text-maroon" : "bg-ivory text-muted"
                    }`}
                  >
                    {ACTOR[a.actor]}
                  </span>
                  {ACTION[a.action] ?? a.action}
                  {typeof a.detail?.look === "string" && <span className="text-muted">: {a.detail.look}</span>}
                  {typeof a.detail?.comment === "string" && a.detail.comment && <span className="block text-xs text-rose">“{a.detail.comment}”</span>}
                  <span className="block text-xs text-muted">{timeAgo(a.createdAt)}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
