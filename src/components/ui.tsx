import { formatINR } from "@/lib/budget";
import { swatch } from "@/lib/colours";

export function Swatches({ colours, size = "md" }: { colours: string[]; size?: "sm" | "md" }) {
  if (!colours.length) return null;
  const dim = size === "sm" ? "h-3.5 w-3.5" : "h-5 w-5";
  return (
    <div className="flex items-center gap-1.5">
      {colours.map((c) => (
        <span key={c} title={c} className={`${dim} rounded-full border border-black/10`} style={{ background: swatch(c) }} />
      ))}
    </div>
  );
}

/** A colour-block picture for looks without a photo. */
export function SwatchArt({ colours, title }: { colours: string[]; title: string }) {
  const cs = colours.length ? colours : ["ivory", "gold"];
  return (
    <div className="flex h-full w-full" aria-label={`Colours: ${cs.join(", ")}`} title={title}>
      {cs.map((c, i) => (
        <div key={c + i} className="flex-1" style={{ background: swatch(c) }} />
      ))}
    </div>
  );
}

const STATUS: Record<string, { label: string; cls: string }> = {
  draft: { label: "Draft", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  published: { label: "Published", cls: "bg-blush text-maroon border-maroon/20" },
  superseded: { label: "Older version", cls: "bg-ivory text-muted border-line" },
  approved: { label: "Confirmed", cls: "bg-sage-soft text-sage border-sage/30" },
  requested: { label: "New request", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  accepted: { label: "Active", cls: "bg-sage-soft text-sage border-sage/30" },
  pending: { label: "Waiting", cls: "bg-ivory text-muted border-line" },
  rejected: { label: "Changes asked", cls: "bg-rose-soft text-rose border-rose/30" },
};

export function Badge({ status, label }: { status: string; label?: string }) {
  const s = STATUS[status] ?? { label: status, cls: "bg-ivory text-muted border-line" };
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${s.cls}`}>{label ?? s.label}</span>;
}

export function DecisionBadge({ decision }: { decision: string }) {
  if (decision === "approved") return <Badge status="approved" label="✓ Approved" />;
  if (decision === "rejected") return <Badge status="rejected" label="✗ Changes asked" />;
  return <Badge status="pending" label="Waiting for client" />;
}

export function BudgetBar({ total, budget, compact = false }: { total: number; budget: number; compact?: boolean }) {
  const pct = budget > 0 ? Math.min(100, (total / budget) * 100) : total > 0 ? 100 : 0;
  const over = total > budget;
  return (
    <div className={compact ? "min-w-40" : ""}>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className={over ? "font-semibold text-rose" : "font-semibold text-ink"}>{formatINR(total)}</span>
        <span className="text-xs text-muted">of {formatINR(budget)}</span>
      </div>
      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-line">
        <div className={`h-full rounded-full ${over ? "bg-rose" : "bg-gold"}`} style={{ width: `${pct}%` }} />
      </div>
      {!compact && (
        <div className={`mt-1 text-xs ${over ? "font-medium text-rose" : "text-muted"}`}>
          {over ? `Over budget by ${formatINR(total - budget)}` : `${formatINR(budget - total)} left`}
        </div>
      )}
    </div>
  );
}

export function Message({ state }: { state?: { error?: string; ok?: string } }) {
  if (!state) return null;
  if (state.error) return <p className="rounded-xl bg-rose-soft px-3 py-2 text-sm text-rose">{state.error}</p>;
  if (state.ok) return <p className="rounded-xl bg-sage-soft px-3 py-2 text-sm text-sage">{state.ok}</p>;
  return null;
}

export function formatDate(d: string | Date | null | undefined, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  if (!d) return "Date to be decided";
  const date = typeof d === "string" ? new Date(d + (d.length === 10 ? "T00:00:00" : "")) : d;
  return date.toLocaleDateString("en-IN", opts);
}

export function timeAgo(d: Date) {
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return formatDate(d, { day: "numeric", month: "short" });
}
