import { formatINR, lookTotal } from "@/lib/budget";
import type { LookWithItems } from "@/lib/plans";
import { SwatchArt, Swatches } from "./ui";

/** Read-only look card, used by the client view and for locked plans. */
export function LookView({ look, footer }: { look: LookWithItems; footer?: React.ReactNode }) {
  return (
    <article className="card overflow-hidden">
      <div className="grid sm:grid-cols-[220px_1fr]">
        <div className="relative aspect-[4/3] bg-ivory sm:aspect-auto sm:min-h-56">
          {look.photoId ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/photos/${look.photoId}`} alt={look.title} className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <div className="absolute inset-0">
              <SwatchArt colours={look.colours} title={look.title} />
            </div>
          )}
        </div>
        <div className="flex flex-col gap-3 p-5">
          <div>
            <h4 className="text-2xl font-semibold leading-tight">{look.title}</h4>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Swatches colours={look.colours} size="sm" />
              {look.colours.length > 0 && <span className="text-xs text-muted">{look.colours.join(" · ")}</span>}
            </div>
          </div>
          {look.fabric && (
            <p className="text-sm">
              <span className="text-muted">Fabric: </span>
              {look.fabric}
            </p>
          )}
          {look.stylingNote && <p className="text-sm leading-relaxed text-ink/85">{look.stylingNote}</p>}
          <table className="w-full text-sm">
            <tbody>
              {look.items.map((i) => (
                <tr key={i.id} className="border-t border-line/70">
                  <td className="py-1.5">
                    {i.name}
                    {i.colour && <span className="text-muted"> · {i.colour}</span>}
                  </td>
                  <td className="py-1.5 text-right tabular-nums">{formatINR(i.price)}</td>
                </tr>
              ))}
              <tr className="border-t border-line">
                <td className="py-1.5 font-medium">Look total</td>
                <td className="py-1.5 text-right font-semibold tabular-nums">{formatINR(lookTotal(look))}</td>
              </tr>
            </tbody>
          </table>
          {footer}
        </div>
      </div>
    </article>
  );
}
