/** The mark: a blue square (the resume) and a pink one (the posting) overprinted; where they cross is the match. */
export function Mark({ size = 24 }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect className="mark__blue" x="3" y="9" width="17" height="17" rx="1" />
      <rect className="mark__pink" x="12" y="4" width="17" height="17" rx="1" />
    </svg>
  );
}

export function Wordmark({ large = false }) {
  return (
    <span className={large ? "wordmark wordmark--large" : "wordmark"}>
      <Mark size={large ? 40 : 26} />
      <span className="wordmark__name">JobVector</span>
    </span>
  );
}
