import Link from "next/link";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireStylist } from "@/lib/auth";
import { formatINR } from "@/lib/budget";
import { listClientsForStylist } from "@/lib/plans";
import { Badge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { acceptRequestAction, declineRequestAction } from "@/app/actions/stylist";

export const metadata = { title: "Clients" };

export default async function Dashboard() {
  const me = await requireStylist();
  const [st] = await db.select({ keyAt: schema.stylists.mcpKeyCreatedAt }).from(schema.stylists).where(eq(schema.stylists.id, me.stylistId));
  const clients = await listClientsForStylist(me.stylistId);
  const requests = clients.filter((c) => c.status === "requested");
  const active = clients.filter((c) => c.status === "accepted");

  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <p className="eyebrow">Stylist dashboard</p>
      <h1 className="mt-2 text-5xl font-semibold">Namaste, {me.name.split(" ")[0]}</h1>

      {!st?.keyAt && (
        <div className="card mt-6 flex flex-wrap items-center justify-between gap-4 border-maroon/30 bg-blush p-5">
          <div>
            <p className="font-semibold">Connect your Claude to WedRobe</p>
            <p className="text-sm text-muted">Then ask Claude to draft wardrobe plans straight into your clients&apos; files.</p>
          </div>
          <Link href="/dashboard/settings" className="btn-primary">Connect Claude</Link>
        </div>
      )}

      {requests.length > 0 && (
        <section className="mt-10">
          <h2 className="text-3xl font-semibold">New requests</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {requests.map((c) => (
              <div key={c.id} className="card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-2xl font-semibold">{c.name}</h3>
                    <p className="text-sm text-muted">
                      {c.functions.map((f) => f.name).join(" · ")} · Budget {formatINR(c.totalBudget)}
                    </p>
                  </div>
                  <Badge status="requested" />
                </div>
                <div className="mt-4 flex gap-2">
                  <form action={acceptRequestAction}>
                    <input type="hidden" name="clientId" value={c.id} />
                    <SubmitButton className="btn-primary btn-sm" pendingText="Accepting…">Accept</SubmitButton>
                  </form>
                  <form action={declineRequestAction}>
                    <input type="hidden" name="clientId" value={c.id} />
                    <SubmitButton className="btn-ghost btn-sm" confirm={`Decline ${c.name}'s request?`} pendingText="…">Decline</SubmitButton>
                  </form>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mt-10">
        <h2 className="text-3xl font-semibold">Clients</h2>
        {active.length === 0 ? (
          <p className="card mt-4 p-6 text-sm text-muted">No active clients yet. Clients find you in the WedRobe directory.</p>
        ) : (
          <div className="card mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-5 py-3 font-medium">Client</th>
                  <th className="px-5 py-3 font-medium">Functions</th>
                  <th className="px-5 py-3 font-medium">Budget</th>
                  <th className="px-5 py-3 font-medium">Plan</th>
                  <th className="px-5 py-3 font-medium">Feedback</th>
                </tr>
              </thead>
              <tbody>
                {active.map((c) => (
                  <tr key={c.id} className="border-b border-line/70 last:border-0 hover:bg-ivory/60">
                    <td className="px-5 py-4">
                      <Link href={`/dashboard/clients/${c.id}`} className="font-display text-xl font-semibold hover:text-maroon">
                        {c.name}
                      </Link>
                    </td>
                    <td className="px-5 py-4 text-muted">{c.functions.map((f) => f.name).join(", ")}</td>
                    <td className="px-5 py-4 tabular-nums">{formatINR(c.totalBudget)}</td>
                    <td className="px-5 py-4">
                      {c.latestPlan ? (
                        <Link href={`/dashboard/plans/${c.latestPlan.id}`} className="inline-flex items-center gap-2 hover:underline">
                          <Badge status={c.latestPlan.status} /> <span className="text-xs text-muted">v{c.latestPlan.version}</span>
                        </Link>
                      ) : (
                        <span className="text-muted">No plan yet</span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      {c.rejectedLooks > 0 ? (
                        <Badge status="rejected" label={`${c.rejectedLooks} change${c.rejectedLooks > 1 ? "s" : ""} asked`} />
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
