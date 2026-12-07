'use client';

import { useState } from 'react';

/** A two-step button: first click asks, second click does. No browser dialogs. */
export function ConfirmButton({
  label,
  confirmLabel = 'Yes, delete',
  question = 'Are you sure?',
  onConfirm,
  className = 'btn-ghost',
}: {
  label: string;
  confirmLabel?: string;
  question?: string;
  onConfirm: () => Promise<void> | void;
  className?: string;
}) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!asking) {
    return (
      <button type="button" className={className} onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted">{question}</span>
      <button
        type="button"
        className="btn-danger px-2.5 py-1"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await onConfirm();
          } finally {
            setBusy(false);
            setAsking(false);
          }
        }}
      >
        {confirmLabel}
      </button>
      <button type="button" className="btn-ghost px-2.5 py-1" onClick={() => setAsking(false)}>
        Cancel
      </button>
    </span>
  );
}
