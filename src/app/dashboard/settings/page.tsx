import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireStylist } from "@/lib/auth";
import { appUrlFromHeaders } from "@/lib/url";
import { formatDate } from "@/components/ui";
import { KeyPanel } from "./KeyPanel";

export const metadata = { title: "Connect Claude" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const me = await requireStylist();
  const { welcome } = await searchParams;
  const [st] = await db.select({ keyAt: schema.stylists.mcpKeyCreatedAt }).from(schema.stylists).where(eq(schema.stylists.id, me.stylistId));
  const base = await appUrlFromHeaders();

  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      {welcome && (
        <p className="mb-6 rounded-xl bg-sage-soft px-4 py-3 text-sm text-sage">
          Welcome to WedRobe, {me.name.split(" ")[0]}! One last step: connect your Claude.
        </p>
      )}
      <p className="eyebrow">Settings</p>
      <h1 className="mt-2 text-5xl font-semibold">Connect your Claude</h1>
      <p className="mt-2 text-muted">
        WedRobe has no AI inside. You connect your own Claude, and it reads your clients&apos; details and writes draft plans
        into WedRobe for you to review. Only you can publish to a client.
      </p>

      <section className="card mt-8 p-6">
        <h2 className="text-2xl font-semibold">1. Your personal MCP link</h2>
        <p className="mt-1 text-sm text-muted">
          {st?.keyAt
            ? `You created a link on ${formatDate(st.keyAt)}. For security it is shown only once. If you've lost it, create a new one: the old link stops working.`
            : "Create your link. Keep it private: anyone with it can read and draft plans for your clients."}
        </p>
        <KeyPanel base={base} hasKey={!!st?.keyAt} />
      </section>

      <section className="card mt-6 p-6">
        <h2 className="text-2xl font-semibold">2. Add it to Claude</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed">
          <li>
            Open <b>Claude</b> (claude.ai or the desktop app) and go to <b>Settings → Connectors</b>.
          </li>
          <li>
            Choose <b>Add custom connector</b>. Name it <b>WedRobe</b> and paste your MCP link as the URL. Then select <b>Add</b>.
          </li>
          <li>
            Start a new chat, make sure <b>WedRobe</b> is switched on in the chat&apos;s tools menu, and try a prompt below.
          </li>
        </ol>
        <p className="mt-3 text-xs text-muted">
          Connectors you add on claude.ai also appear in the Claude mobile app, so you can plan from your phone.
        </p>
      </section>

      <section className="card mt-6 p-6">
        <h2 className="text-2xl font-semibold">3. Things to ask Claude</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {[
            "List my clients in WedRobe.",
            "Look at Amrut's profile in WedRobe and draft a complete wedding wardrobe plan within each function's budget.",
            "Change the Haldi outfit from yellow to white and keep it under budget.",
            "Check Amrut's feedback and revise the looks he rejected.",
          ].map((p) => (
            <li key={p} className="rounded-xl bg-ivory px-3 py-2 italic">“{p}”</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
