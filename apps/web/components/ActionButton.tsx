"use client";

import { useActionState, type ReactNode } from "react";
import type { ActionResult } from "@/app/actions";

interface ActionButtonProps {
  /** a server action with its arguments already bound */
  action: () => Promise<ActionResult>;
  children: ReactNode;
  pendingLabel?: string;
  className?: string;
  /** accessible name when the visible label is an icon */
  label?: string;
  /** for toggle buttons such as "favourite" */
  pressed?: boolean;
  /** asks before running the action */
  confirm?: string;
  /** shows the success message next to the button */
  showSuccess?: boolean;
}

/** One button in its own form that runs a server action and shows the error it returns. */
export function ActionButton({ action, children, pendingLabel, className = "button", label, pressed, confirm, showSuccess }: ActionButtonProps) {
  const [state, formAction, pending] = useActionState<ActionResult | null>(async () => action(), null);

  return (
    <form
      action={formAction}
      className="action-form"
      onSubmit={(event) => {
        if (confirm && !window.confirm(confirm)) event.preventDefault();
      }}
    >
      <button type="submit" className={className} disabled={pending} aria-label={label} aria-pressed={pressed}>
        {pending && pendingLabel ? pendingLabel : children}
      </button>
      <span aria-live="polite" className="action-message">
        {state && !state.ok && <span className="error">{state.message ?? "Something went wrong"}</span>}
        {state?.ok && showSuccess && state.message && <span className="success">{state.message}</span>}
      </span>
    </form>
  );
}
