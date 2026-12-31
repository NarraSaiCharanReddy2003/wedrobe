"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import {
  addLookAction,
  deleteLookAction,
  publishAction,
  removePhotoAction,
  saveLookAction,
  uploadPhotoAction,
} from "@/app/actions/stylist";
import { Message, SwatchArt, Swatches } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

type Item = { name: string; price: number; colour: string };
type LookData = {
  id: string;
  function: string;
  title: string;
  colours: string[];
  fabric: string;
  stylingNote: string;
  photoId: string | null;
  decision: string;
  comment: string | null;
  items: Item[];
};

const inr = (n: number) => "₹" + Math.round(n || 0).toLocaleString("en-IN");

export function LookEditor({ look, planId, functions }: { look: LookData; planId: string; functions: string[] }) {
  const [state, action] = useActionState(saveLookAction, undefined);
  const [items, setItems] = useState<Item[]>(look.items.length ? look.items : [{ name: "", price: 0, colour: "" }]);
  const [colours, setColours] = useState(look.colours.join(", "));
  const [dirty, setDirty] = useState(false);
  const total = items.reduce((s, i) => s + (Number(i.price) || 0), 0);
  const colourList = colours.split(",").map((c) => c.trim()).filter(Boolean);

  const touch = () => setDirty(true);
  const setItem = (i: number, patch: Partial<Item>) => {
    setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
    touch();
  };

  return (
    <article className="card overflow-hidden">
      {look.decision === "rejected" && look.comment && (
        <div className="border-b border-rose/20 bg-rose-soft px-5 py-3 text-sm text-rose">
          <b>Client asked for changes:</b> “{look.comment}”
        </div>
      )}
      {look.decision === "approved" && (
        <div className="border-b border-sage/20 bg-sage-soft px-5 py-2 text-xs font-medium text-sage">✓ Client approved this look in the last version</div>
      )}
      <div className="grid md:grid-cols-[220px_1fr]">
        <div className="flex flex-col gap-2 border-b border-line bg-ivory p-4 md:border-b-0 md:border-r">
          <div className="relative aspect-[4/5] overflow-hidden rounded-xl border border-line bg-paper">
            {look.photoId ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/photos/${look.photoId}`} alt={look.title} className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <div className="absolute inset-0">
                <SwatchArt colours={colourList} title={look.title} />
              </div>
            )}
          </div>
          <PhotoControls lookId={look.id} hasPhoto={!!look.photoId} />
        </div>

        <form action={action} className="space-y-4 p-5" onChange={touch}>
          <input type="hidden" name="lookId" value={look.id} />
          <input type="hidden" name="planId" value={planId} />
          <input type="hidden" name="items" value={JSON.stringify(items.map((i) => ({ ...i, price: Number(i.price) || 0, colour: i.colour || null })))} />
          <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
            <div>
              <label className="label">Look title</label>
              <input name="title" defaultValue={look.title} className="input font-display text-lg font-semibold" required />
            </div>
            <div>
              <label className="label">Function</label>
              <select name="function" defaultValue={look.function} className="input">
                {functions.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Colours (comma separated)</label>
              <div className="flex items-center gap-2">
                <input name="colours" value={colours} onChange={(e) => setColours(e.target.value)} className="input" />
                <Swatches colours={colourList} size="sm" />
              </div>
            </div>
            <div>
              <label className="label">Fabric</label>
              <input name="fabric" defaultValue={look.fabric} className="input" />
            </div>
          </div>
          <div>
            <label className="label">Styling note</label>
            <textarea name="styling_note" defaultValue={look.stylingNote} className="input min-h-20" />
          </div>

          <div>
            <label className="label">Items and prices</label>
            <div className="space-y-2">
              {items.map((it, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    value={it.name}
                    onChange={(e) => setItem(i, { name: e.target.value })}
                    placeholder="Item, e.g. Blazer"
                    className="input flex-1 py-1.5"
                    aria-label="Item name"
                  />
                  <input
                    value={it.colour}
                    onChange={(e) => setItem(i, { colour: e.target.value })}
                    placeholder="Colour"
                    className="input hidden w-28 py-1.5 sm:block"
                    aria-label="Item colour"
                  />
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">₹</span>
                    <input
                      type="number"
                      min={0}
                      step={100}
                      value={Number.isFinite(it.price) ? it.price : 0}
                      onChange={(e) => setItem(i, { price: Number(e.target.value) })}
                      className="input w-32 py-1.5 pl-7 text-right tabular-nums"
                      aria-label="Price in rupees"
                    />
                  </div>
                  <button
                    type="button"
                    className="btn-ghost btn-sm"
                    aria-label="Remove item"
                    disabled={items.length === 1}
                    onClick={() => {
                      setItems((xs) => xs.filter((_, j) => j !== i));
                      touch();
                    }}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between">
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={() => {
                  setItems((xs) => [...xs, { name: "", price: 0, colour: "" }]);
                  touch();
                }}
              >
                + Add item
              </button>
              <span className="text-sm">
                Look total <b className="tabular-nums">{inr(total)}</b>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
            <SubmitButton className="btn-primary btn-sm" pendingText="Saving…">Save look</SubmitButton>
            {dirty && !state?.ok && <span className="text-xs text-muted">Unsaved changes</span>}
            <Message state={state} />
          </div>
        </form>
      </div>
      <form action={deleteLookAction} className="flex justify-end border-t border-line px-5 py-2">
        <input type="hidden" name="lookId" value={look.id} />
        <SubmitButton className="btn-ghost btn-sm text-rose" confirm={`Delete “${look.title}”?`} pendingText="Deleting…">
          Delete look
        </SubmitButton>
      </form>
    </article>
  );
}

/** Resizes the photo in the browser before upload, so phone photos stay small. */
async function shrink(file: File, max = 1400): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("resize failed"))), "image/jpeg", 0.85));
}

function PhotoControls({ lookId, hasPhoto }: { lookId: string; hasPhoto: boolean }) {
  const [state, action] = useActionState(uploadPhotoAction, undefined);
  const [pending, start] = useTransition();
  const [localError, setLocalError] = useState<string>();
  const input = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-2">
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setLocalError(undefined);
          try {
            const blob = await shrink(f);
            const fd = new FormData();
            fd.set("lookId", lookId);
            fd.set("photo", new File([blob], "look.jpg", { type: "image/jpeg" }));
            start(() => action(fd));
          } catch {
            setLocalError("Couldn't read that image. Try a JPG or PNG.");
          }
          e.target.value = "";
        }}
      />
      <button type="button" className="btn-secondary btn-sm w-full" disabled={pending} onClick={() => input.current?.click()}>
        {pending ? "Uploading…" : hasPhoto ? "Change photo" : "Upload photo"}
      </button>
      {hasPhoto && (
        <form action={removePhotoAction}>
          <input type="hidden" name="lookId" value={lookId} />
          <SubmitButton className="btn-ghost btn-sm w-full" pendingText="Removing…">Remove photo</SubmitButton>
        </form>
      )}
      {(state?.error || localError) && <p className="text-xs text-rose">{state?.error ?? localError}</p>}
    </div>
  );
}

export function AddLookButton({ planId, fn }: { planId: string; fn: string }) {
  const [state, action] = useActionState(addLookAction, undefined);
  return (
    <form action={action} className="flex items-center gap-3">
      <input type="hidden" name="planId" value={planId} />
      <input type="hidden" name="function" value={fn} />
      <SubmitButton className="btn-ghost btn-sm border border-dashed border-line" pendingText="Adding…">
        + Add a look for {fn}
      </SubmitButton>
      {state?.error && <Message state={state} />}
    </form>
  );
}

export function PublishButton({ planId, warnings, clientName }: { planId: string; warnings: string[]; clientName: string }) {
  const [state, action] = useActionState(publishAction, undefined);
  const confirmText =
    warnings.length > 0
      ? `This plan has ${warnings.length} budget warning${warnings.length > 1 ? "s" : ""}:\n\n${warnings.join("\n")}\n\nPublish to ${clientName} anyway?`
      : `Publish this plan to ${clientName}? They will be able to see it straight away.`;
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="planId" value={planId} />
      <SubmitButton className="btn-primary btn-sm" confirm={confirmText} pendingText="Publishing…">
        Publish to {clientName}
      </SubmitButton>
      {state?.error && <Message state={state} />}
    </form>
  );
}
