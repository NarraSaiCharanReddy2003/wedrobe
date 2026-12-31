import Link from "next/link";
import { requireClient } from "@/lib/auth";
import { formatINR, planSummary } from "@/lib/budget";
import { getClientRecordForUser, getFunctions, getVisiblePlanForClient } from "@/lib/plans";
import { LookView } from "@/components/LookView";
import { Badge, BudgetBar, formatDate } from "@/components/ui";
import { ConfirmPlan, DecisionControls } from "./ClientControls";

export const metadata = { title: "My wedding" };

export default async function MyWedding({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const user = await requireClient();
  const { sent } = await searchParams;
  const rec = await getClientRecordForUser(user.id);

  if (!rec) {
    return (
      <Shell title={`Hello, ${user.name.split(" ")[0]}`}>
        <div className="card p-8 text-center">
          <p className="text-muted">You haven&apos;t chosen a stylist yet.</p>
          <Link href="/stylists" className="btn-primary mt-4">Find a stylist</Link>
        </div>
      </Shell>
    );
  }

  const { client, stylistName } = rec;
  const first = stylistName.split(" ")[0];
  const fns = await getFunctions(client.id);

  if (client.status !== "accepted") {
    return (
      <Shell title={`Hello, ${user.name.split(" ")[0]}`}>
        {sent && <p className="mb-4 rounded-xl bg-sage-soft px-4 py-3 text-sm text-sage">Your request was sent to {stylistName}.</p>}
        <div className="card p-8">
          <Badge status={client.status} label={client.status === "declined" ? "Not available" : "Request sent"} />
          <h2 className="mt-3 text-3xl font-semibold">
            {client.status === "declined" ? `${first} can't take your wedding` : `Waiting for ${first} to accept`}
          </h2>
          <p className="mt-2 text-sm text-muted">
            {client.status === "declined"
              ? "Choose another stylist from the directory."
              : `You asked for ${fns.length} function${fns.length === 1 ? "" : "s"} with a total budget of ${formatINR(client.totalBudget)}.`}
          </p>
          {client.status === "declined" && <Link href="/stylists" className="btn-primary mt-4">Find another stylist</Link>}
        </div>
      </Shell>
    );
  }

  const visible = await getVisiblePlanForClient(client.id);
  if (!visible) {
    return (
      <Shell title="Your wedding wardrobe">
        <div className="card p-8">
          <Badge status="accepted" label={`${stylistName} is your stylist`} />
          <h2 className="mt-3 text-3xl font-semibold">{first} is preparing your plan</h2>
          <p className="mt-2 text-sm text-muted">You&apos;ll see every look here as soon as it&apos;s published.</p>
          <ul className="mt-6 grid gap-2 sm:grid-cols-2">
            {fns.map((f) => (
              <li key={f.id} className="rounded-xl border border-line px-4 py-3 text-sm">
                <span className="font-medium">{f.name}</span>
                <span className="text-muted"> · {formatDate(f.eventDate)} · {formatINR(f.budget)}</span>
              </li>
            ))}
          </ul>
        </div>
      </Shell>
    );
  }

  const { plan, looks } = visible;
  const summary = planSummary(fns, looks, client.totalBudget);
  const locked = plan.status === "approved";
  const allApproved = looks.length > 0 && looks.every((l) => l.clientDecision === "approved");

  return (
    <Shell title="Your wedding wardrobe" subtitle={`Planned by ${stylistName} · Version ${plan.version}`}>
      <div className="card grid gap-6 p-6 sm:grid-cols-[1fr_280px] sm:items-center">
        <div>
          {locked ? <Badge status="approved" label="✓ Plan confirmed" /> : <Badge status="published" label="Ready for your review" />}
          {plan.summary && <p className="mt-3 text-lg leading-relaxed">{plan.summary}</p>}
          <p className="mt-2 text-sm text-muted">
            {summary.approvedLooks} of {summary.totalLooks} looks approved
            {!locked && " · Approve each look, or tell your stylist what to change."}
          </p>
        </div>
        <BudgetBar total={summary.grandTotal} budget={client.totalBudget} />
      </div>

      {!locked && allApproved && <ConfirmPlan planId={plan.id} />}

      <div className="mt-10 space-y-12">
        {fns.map((f) => {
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
              {fl.length === 0 ? (
                <p className="text-sm text-muted">No look for this function yet.</p>
              ) : (
                <div className="space-y-5">
                  {fl.map((l) => (
                    <LookView
                      key={l.id}
                      look={l}
                      footer={<DecisionControls lookId={l.id} decision={l.clientDecision} comment={l.clientComment} locked={locked} />}
                    />
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </Shell>
  );
}

function Shell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-4xl px-5 py-12">
      <h1 className="text-5xl font-semibold">{title}</h1>
      {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
      <div className="mt-8">{children}</div>
    </div>
  );
}
