import { useEffect, useRef, useState } from "react";

/**
 * A destructive action confirmed in place: the first press arms it, the
 * second carries it out. No modal; Escape or Cancel disarms it.
 */
export function ConfirmButton({ label, confirmLabel, onConfirm, busy = false, busyLabel = "Working" }) {
  const [armed, setArmed] = useState(false);
  const confirmRef = useRef(null);

  useEffect(() => {
    if (armed) confirmRef.current?.focus();
  }, [armed]);

  if (!armed) {
    return (
      <button type="button" className="btn btn--quiet btn--danger" onClick={() => setArmed(true)}>
        {label}
      </button>
    );
  }

  return (
    <span className="confirm" onKeyDown={(event) => event.key === "Escape" && setArmed(false)}>
      <button
        ref={confirmRef}
        type="button"
        className="btn btn--danger-solid"
        aria-busy={busy || undefined}
        disabled={busy}
        onClick={onConfirm}
      >
        {busy ? busyLabel : confirmLabel}
      </button>
      <button type="button" className="btn btn--quiet" onClick={() => setArmed(false)} disabled={busy}>
        Cancel
      </button>
    </span>
  );
}
