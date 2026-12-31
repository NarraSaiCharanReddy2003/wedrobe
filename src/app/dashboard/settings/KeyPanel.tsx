"use client";

import { useActionState } from "react";
import { regenerateKeyAction } from "@/app/actions/stylist";
import { CopyButton } from "@/components/CopyButton";
import { SubmitButton } from "@/components/SubmitButton";

export function KeyPanel({ base, hasKey }: { base: string; hasKey: boolean }) {
  const [state, action] = useActionState(regenerateKeyAction, undefined);
  // Use the address in the browser bar, so the link is right on localhost, a tunnel or the live site.
  const origin = typeof window !== "undefined" ? window.location.origin : base;
  const link = state?.key ? `${origin}/api/mcp?key=${state.key}` : null;

  return (
    <div className="mt-4">
      {link ? (
        <div className="rounded-xl border border-maroon/30 bg-blush p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-maroon">Copy this now. It won&apos;t be shown again.</p>
          <code className="mt-2 block break-all rounded-lg bg-paper p-3 text-xs">{link}</code>
          <div className="mt-3">
            <CopyButton text={link} label="Copy MCP link" />
          </div>
        </div>
      ) : (
        <form action={action}>
          <SubmitButton
            className={hasKey ? "btn-secondary" : "btn-primary"}
            confirm={hasKey ? "Create a new link? Your current link will stop working in Claude." : undefined}
            pendingText="Creating…"
          >
            {hasKey ? "Create a new link" : "Create my MCP link"}
          </SubmitButton>
        </form>
      )}
    </div>
  );
}
