import { Link } from "react-router";
import { Wordmark } from "../components/Wordmark";

export default function NotFound() {
  return (
    <div className="auth">
      <header className="auth__bar container">
        <Link to="/" aria-label="JobVector, home">
          <Wordmark />
        </Link>
      </header>
      <main id="main" className="container notfound">
        <h1>Nothing at this address.</h1>
        <p className="lead">The link may be old, or the report was deleted.</p>
        <Link to="/" className="btn btn--quiet">
          Go to the front page
        </Link>
      </main>
    </div>
  );
}
