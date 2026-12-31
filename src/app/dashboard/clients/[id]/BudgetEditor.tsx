"use client";

import { useActionState, useState } from "react";
import { updateBudgetsAction } from "@/app/actions/stylist";
import { Message } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

export function BudgetEditor({
  clientId,
  totalBudget,
  functions,
}: {
  clientId: string;
  totalBudget: number;
  functions: { id: string; name: string; date: string; budget: number }[];
}) {
  const [state, action] = useActionState(updateBudgetsAction, undefined);
  const [total, setTotal] = useState(totalBudget);
  const [values, setValues] = useState<Record<string, number>>(Object.fromEntries(functions.map((f) => [f.id, f.budget])));
  const sum = Object.values(values).reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0);
  const diff = total - sum;

  return (
    <form action={action} className="mt-4 space-y-2">
      <input type="hidden" name="clientId" value={clientId} />
      {functions.map((f) => (
        <div key={f.id} className="flex items-center justify-between gap-3">
          <label htmlFor={`b_${f.id}`} className="text-sm">
            <span className="font-medium">{f.name}</span> <span className="text-xs text-muted">{f.date}</span>
          </label>
          <input
            id={`b_${f.id}`}
            name={`budget_${f.id}`}
            type="number"
            min={0}
            step={500}
            className="input w-36 py-1.5 text-right tabular-nums"
            value={values[f.id]}
            onChange={(e) => setValues((v) => ({ ...v, [f.id]: Number(e.target.value) }))}
          />
        </div>
      ))}
      <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
        <label htmlFor="totalBudget" className="text-sm font-semibold">Total budget</label>
        <input
          id="totalBudget"
          name="totalBudget"
          type="number"
          min={0}
          step={1000}
          className="input w-36 py-1.5 text-right font-semibold tabular-nums"
          value={total}
          onChange={(e) => setTotal(Number(e.target.value))}
        />
      </div>
      <p className={`text-xs ${diff === 0 ? "text-sage" : "text-rose"}`}>
        Functions add up to {inr(sum)}
        {diff === 0 ? " ✓ matches the total" : diff > 0 ? `, ${inr(diff)} not allocated` : `, ${inr(-diff)} over the total`}
      </p>
      <div className="flex items-center gap-3 pt-2">
        <SubmitButton className="btn-secondary btn-sm">Save budgets</SubmitButton>
        <Message state={state} />
      </div>
    </form>
  );
}
