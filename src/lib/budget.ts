// All budget maths in WedRobe. Plain arithmetic only — no AI.

export type ItemLike = { price: number };
export type LookLike = { functionId: string; items: ItemLike[]; clientDecision?: string };
export type FunctionLike = { id: string; name: string; budget: number };

export type FunctionTotal = {
  functionId: string;
  function: string;
  budget: number;
  total: number;
  remaining: number;
  usedPct: number;
  overBudget: boolean;
};

/** Split a total budget evenly across functions; the remainder goes to the last one. */
export function defaultSplit(totalBudget: number, count: number): number[] {
  if (count <= 0) return [];
  const each = Math.floor(totalBudget / count);
  const parts = Array.from({ length: count }, () => each);
  parts[count - 1] += totalBudget - each * count;
  return parts;
}

export function lookTotal(look: { items: ItemLike[] }): number {
  return look.items.reduce((sum, i) => sum + i.price, 0);
}

export function usedPct(total: number, budget: number): number {
  if (budget <= 0) return total > 0 ? 100 : 0;
  return Math.round((total / budget) * 1000) / 10; // one decimal place
}

export function functionTotals(fns: FunctionLike[], looks: LookLike[]): FunctionTotal[] {
  return fns.map((f) => {
    const total = looks.filter((l) => l.functionId === f.id).reduce((s, l) => s + lookTotal(l), 0);
    return {
      functionId: f.id,
      function: f.name,
      budget: f.budget,
      total,
      remaining: f.budget - total,
      usedPct: usedPct(total, f.budget),
      overBudget: total > f.budget,
    };
  });
}

export function planSummary(fns: FunctionLike[], looks: LookLike[], totalBudget: number) {
  const perFunction = functionTotals(fns, looks);
  const grandTotal = perFunction.reduce((s, f) => s + f.total, 0);
  const budgetSplitSum = fns.reduce((s, f) => s + f.budget, 0);
  const approved = looks.filter((l) => l.clientDecision === "approved").length;
  const warnings: string[] = [];
  for (const f of perFunction) {
    if (f.overBudget) {
      warnings.push(`${f.function} is over budget by ${formatINR(f.total - f.budget)} (${formatINR(f.total)} of ${formatINR(f.budget)}).`);
    }
  }
  if (grandTotal > totalBudget) {
    warnings.push(`The whole wedding is over the total budget by ${formatINR(grandTotal - totalBudget)}.`);
  }
  if (budgetSplitSum !== totalBudget) {
    warnings.push(`Function budgets add up to ${formatINR(budgetSplitSum)}, but the total budget is ${formatINR(totalBudget)}.`);
  }
  return {
    perFunction,
    grandTotal,
    totalBudget,
    remaining: totalBudget - grandTotal,
    usedPct: usedPct(grandTotal, totalBudget),
    budgetSplitSum,
    approvedLooks: approved,
    totalLooks: looks.length,
    warnings,
  };
}

/** Indian number format, e.g. 200000 → ₹2,00,000 */
export function formatINR(n: number): string {
  const sign = n < 0 ? "-" : "";
  return sign + "₹" + Math.abs(Math.round(n)).toLocaleString("en-IN");
}
