"use client";

import { useActionState, useState } from "react";
import { requestStylistAction } from "@/app/actions/client";
import { Message } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

const FUNCTIONS = ["Engagement", "Haldi", "Mehendi", "Sangeet", "Wedding", "Reception"];

export function RequestForm({ stylistId, loggedIn }: { stylistId: string; loggedIn: boolean }) {
  const [state, action] = useActionState(requestStylistAction, undefined);
  const [picked, setPicked] = useState<string[]>(["Haldi", "Wedding", "Reception"]);

  return (
    <form action={action} className="mt-8 space-y-6">
      <input type="hidden" name="stylistId" value={stylistId} />

      {!loggedIn && (
        <section className="card p-6">
          <h2 className="text-2xl font-semibold">Your account</h2>
          <p className="mt-1 text-sm text-muted">So you can see your plan and approve looks.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="name">Name</label>
              <input className="input" id="name" name="name" required />
            </div>
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input className="input" id="email" name="email" type="email" autoComplete="email" required />
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <input className="input" id="password" name="password" type="password" minLength={8} autoComplete="new-password" required />
            </div>
          </div>
        </section>
      )}

      <section className="card p-6">
        <h2 className="text-2xl font-semibold">Functions and budget</h2>
        <div className="mt-4 space-y-2">
          {FUNCTIONS.map((f) => {
            const on = picked.includes(f);
            return (
              <div key={f} className={`flex flex-wrap items-center gap-3 rounded-xl border px-3 py-2 ${on ? "border-maroon/40 bg-blush/50" : "border-line"}`}>
                <label className="flex min-w-36 items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    name={`fn_${f}`}
                    checked={on}
                    onChange={(e) => setPicked((p) => (e.target.checked ? [...p, f] : p.filter((x) => x !== f)))}
                    className="h-4 w-4 accent-maroon"
                  />
                  {f}
                </label>
                {on && <input type="date" name={`date_${f}`} className="input w-auto py-1.5" aria-label={`${f} date`} />}
              </div>
            );
          })}
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-line px-3 py-2">
            <input name="fn_custom" placeholder="Another function, e.g. Varmala" className="input w-56 py-1.5" />
            <input type="date" name="date_custom" className="input w-auto py-1.5" aria-label="Other function date" />
          </div>
        </div>
        <div className="mt-5 max-w-xs">
          <label className="label" htmlFor="totalBudget">Total outfit budget (₹)</label>
          <input className="input" id="totalBudget" name="totalBudget" type="number" min={1000} step={1000} placeholder="200000" required />
          <p className="mt-1 text-xs text-muted">Across all functions. Your stylist splits it per function.</p>
        </div>
      </section>

      <section className="card p-6">
        <h2 className="text-2xl font-semibold">Fit and style</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-4">
          <div>
            <label className="label" htmlFor="heightCm">Height (cm)</label>
            <input className="input" id="heightCm" name="heightCm" type="number" min={100} max={250} />
          </div>
          <div>
            <label className="label" htmlFor="chestIn">Chest (in)</label>
            <input className="input" id="chestIn" name="chestIn" type="number" min={20} max={70} />
          </div>
          <div>
            <label className="label" htmlFor="waistIn">Waist (in)</label>
            <input className="input" id="waistIn" name="waistIn" type="number" min={20} max={70} />
          </div>
          <div>
            <label className="label" htmlFor="fitPreference">Fit</label>
            <select className="input" id="fitPreference" name="fitPreference" defaultValue="Slim fit">
              <option>Slim fit</option>
              <option>Regular fit</option>
              <option>Relaxed fit</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="coloursLike">Colours you love</label>
            <input className="input" id="coloursLike" name="coloursLike" placeholder="ivory, pastel green, gold" />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="coloursAvoid">Colours to avoid</label>
            <input className="input" id="coloursAvoid" name="coloursAvoid" placeholder="bright red" />
          </div>
          <div className="sm:col-span-4">
            <label className="label" htmlFor="styleNote">Anything else</label>
            <textarea
              className="input min-h-24"
              id="styleNote"
              name="styleNote"
              maxLength={1000}
              placeholder="Type of ceremony, venue, comfort, outfits you've liked before…"
            />
          </div>
        </div>
      </section>

      <Message state={state} />
      <SubmitButton className="btn-primary w-full" pendingText="Sending…">Send my request</SubmitButton>
    </form>
  );
}
