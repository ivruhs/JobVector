import { Navigate, Outlet, useLocation, useSearchParams } from "react-router";
import { safeNext, useSession } from "../lib/session";
import { AppBar } from "./AppBar";
import { ErrorPanel } from "./States";

function Checking() {
  return (
    <div className="checking" role="status">
      <span className="visually-hidden">Checking your session</span>
    </div>
  );
}

/** Signed-in screens: the app bar over the page, or a trip to sign in. */
export function AppLayout() {
  const { user, checking, unreachable } = useSession();
  const location = useLocation();

  if (checking) return <Checking />;
  if (unreachable) {
    return (
      <main className="container app-main">
        <ErrorPanel title="Can’t reach JobVector" onRetry={() => window.location.reload()}>
          The server didn&rsquo;t answer. Check your connection, then try again.
        </ErrorPanel>
      </main>
    );
  }
  if (!user) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <AppBar user={user} />
      <main id="main" className="container app-main" tabIndex={-1}>
        <Outlet />
      </main>
    </>
  );
}

/**
 * Sign-in and sign-up: a signed-in visitor goes on to where they were heading
 * (the safe `next` path), or to their reports.
 */
export function GuestOnly() {
  const { user, checking } = useSession();
  const [params] = useSearchParams();
  if (checking) return <Checking />;
  if (user) return <Navigate to={safeNext(params.get("next"))} replace />;
  return <Outlet />;
}
