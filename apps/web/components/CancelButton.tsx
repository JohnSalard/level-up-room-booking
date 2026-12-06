"use client";

import { useState, useTransition } from "react";
import { cancelBookingAction } from "@/app/actions";

export function CancelButton({ bookingId }: { bookingId: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onCancel() {
    if (!window.confirm("Cancel this booking?")) return;
    startTransition(async () => {
      const result = await cancelBookingAction(bookingId);
      setError(result.ok ? null : (result.message ?? "Could not cancel the booking"));
    });
  }

  return (
    <div className="cancel">
      <button type="button" className="button secondary" disabled={pending} onClick={onCancel}>
        {pending ? "Cancelling…" : "Cancel"}
      </button>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
