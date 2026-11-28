import { Link, NavLink, useNavigate } from "react-router";
import { useDispatch } from "react-redux";
import { apiSlice, useLogoutMutation } from "../api/api";
import { Wordmark } from "./Wordmark";
import { clearLastResume } from "../lib/lastResume";

/** The signed-in shell: one top bar, three destinations and sign out. */
export function AppBar({ user }) {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [logout, { isLoading }] = useLogoutMutation();

  async function signOut() {
    clearLastResume();
    try {
      await logout().unwrap();
    } finally {
      dispatch(apiSlice.util.resetApiState());
      navigate("/login", { replace: true });
    }
  }

  return (
    <header className="appbar">
      <div className="container appbar__inner">
        <Link to="/reports" className="appbar__home" aria-label="JobVector, your reports">
          <Wordmark />
        </Link>
        <nav className="appbar__nav" aria-label="Main">
          <NavLink to="/reports" end>
            Reports
          </NavLink>
          <NavLink to="/settings">Settings</NavLink>
        </nav>
        <div className="appbar__end">
          <span className="appbar__user" title={user.email}>
            {user.name}
          </span>
          <button type="button" className="linkish" onClick={signOut} disabled={isLoading}>
            Sign out
          </button>
          <Link to="/reports/new" className="btn btn--small">
            <span>
              New<span className="appbar__long"> analysis</span>
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}
