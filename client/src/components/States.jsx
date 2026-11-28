import { Link } from "react-router";

/** Placeholder rows in the shape of the table that is loading. */
export function SkeletonRows({ rows = 4, label = "Loading" }) {
  return (
    <div className="skeleton" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, index) => (
        <div className="skeleton__row" key={index}>
          <span className="skeleton__bar skeleton__bar--wide" />
          <span className="skeleton__bar" />
          <span className="skeleton__bar skeleton__bar--short" />
        </div>
      ))}
    </div>
  );
}

export function ErrorPanel({ title, children, onRetry }) {
  return (
    <div className="panel panel--error" role="alert">
      <h2 className="panel__title">{title}</h2>
      <p>{children}</p>
      {onRetry && (
        <button type="button" className="btn btn--quiet" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyPanel({ title, children, action, to }) {
  return (
    <div className="panel">
      <h2 className="panel__title">{title}</h2>
      <p>{children}</p>
      {action && (
        <Link className="btn" to={to}>
          {action}
        </Link>
      )}
    </div>
  );
}
