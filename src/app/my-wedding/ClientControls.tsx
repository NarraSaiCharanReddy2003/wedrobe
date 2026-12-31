"use client";

import { useActionState, useState } from "react";
import { confirmPlanAction, decisionAction } from "@/app/actions/client";
import { Message } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export function DecisionControls({
  lookId,
  decision,
  comment,
  locked,
}: {
  lookId: string;
  decision: string;
  comment: string | null;
  locked: boolean;
}) {
  const [state, action] = useActionState(decisionAction, undefined);
  const [asking, setAsking] = useState(false);

  return (
    <div className="mt-1 border-t border-line pt-4">
      {decision === "approved" && <p className="text-sm font-medium text-sage">✓ You approved this look</p>}
      {decision === "rejected" && (
        <div className="rounded-xl bg-rose-soft px-3 py-2 text-sm text-rose">
          <span className="font-medium">You asked for changes:</span> {comment}
        </div>
      )}
      {!locked && (
        <form action={action} className="mt-3 space-y-3">
          <input type="hidden" name="lookId" value={lookId} />
          {asking && (
            <textarea
              name="comment"
              autoFocus
              required
              maxLength={1000}
              className="input min-h-20"
              placeholder="What should change? e.g. too dark, I'd like something lighter"
            />
          )}
          <div className="flex flex-wrap gap-2">
            {!asking && decision !== "approved" && (
              <SubmitButton name="decision" value="approved" className="btn btn-sm bg-sage text-white hover:bg-sage/90">
                ✓ Approve
              </SubmitButton>
            )}
            {asking ? (
              <>
                <SubmitButton name="decision" value="rejected" className="btn-primary btn-sm" pendingText="Sending…">
                  Send to stylist
                </SubmitButton>
                <button type="button" className="btn-ghost btn-sm" onClick={() => setAsking(false)}>Cancel</button>
              </>
            ) : (
              <button type="button" className="btn-secondary btn-sm" onClick={() => setAsking(true)}>
                {decision === "rejected" ? "Change my comment" : decision === "approved" ? "Ask for changes instead" : "✗ Ask for changes"}
              </button>
            )}
          </div>
          {state?.error && <Message state={state} />}
        </form>
      )}
    </div>
  );
}

export function ConfirmPlan({ planId }: { planId: string }) {
  const [state, action] = useActionState(confirmPlanAction, undefined);
  return (
    <form action={action} className="card mt-6 flex flex-wrap items-center justify-between gap-4 border-sage/40 bg-sage-soft p-5">
      <input type="hidden" name="planId" value={planId} />
      <div>
        <p className="text-lg font-semibold text-sage">Every look is approved</p>
        <p className="text-sm text-sage/80">Confirm the plan so your stylist can start sourcing and stitching.</p>
      </div>
      <SubmitButton className="btn bg-sage text-white hover:bg-sage/90" confirm="Confirm this plan? It will be locked." pendingText="Confirming…">
        Confirm plan
      </SubmitButton>
      <Message state={state} />
    </form>
  );
}
