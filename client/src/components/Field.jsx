import { useId, useState } from "react";

/**
 * A labelled input or textarea with its help and error text wired up for
 * assistive tech. The help line reserves its height so the form never jumps.
 * Password inputs get a Show/Hide toggle inside the field.
 */
export function Field({ label, error, help, multiline = false, className = "", aside, type, ...props }) {
  const id = useId();
  const helpId = `${id}-help`;
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === "password";
  const Control = multiline ? "textarea" : "input";

  const control = (
    <Control
      id={id}
      className="field__control"
      type={multiline ? undefined : isPassword && revealed ? "text" : type}
      aria-invalid={error ? true : undefined}
      aria-describedby={error || help ? helpId : undefined}
      {...(isPassword ? { autoCapitalize: "none", autoCorrect: "off", spellCheck: false } : {})}
      {...props}
    />
  );

  return (
    <div className={`field ${className}`}>
      <div className="field__top">
        <label htmlFor={id}>{label}</label>
        {aside}
      </div>
      {isPassword ? (
        <div className="field__secret">
          {control}
          <button
            type="button"
            className="field__reveal"
            aria-controls={id}
            aria-pressed={revealed}
            aria-label={revealed ? "Hide password" : "Show password"}
            onClick={() => setRevealed((value) => !value)}
          >
            {revealed ? "Hide" : "Show"}
          </button>
        </div>
      ) : (
        control
      )}
      <p id={helpId} className={error ? "field__help field__help--error" : "field__help"}>
        {error || help}
      </p>
    </div>
  );
}

/** A form-level message, announced when it changes. */
export function FormMessage({ children, tone = "error" }) {
  return (
    <div className={`form-message form-message--${tone}`} role={tone === "error" ? "alert" : "status"}>
      {children}
    </div>
  );
}
