import { useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { errorMessage, fieldErrors, useLoginMutation, useRegisterMutation } from "../api/api";
import { Field, FormMessage } from "../components/Field";
import { Wordmark } from "../components/Wordmark";
import { safeNext } from "../lib/session";

function AuthFrame({ title, lead, children }) {
  return (
    <div className="auth">
      <header className="auth__bar container">
        <Link to="/" aria-label="JobVector, home">
          <Wordmark />
        </Link>
      </header>
      <main id="main" className="container auth__grid">
        <div className="auth__intro">
          <h1>{title}</h1>
          <p className="lead">{lead}</p>
        </div>
        <div className="auth__form">{children}</div>
      </main>
    </div>
  );
}

/** Client-side checks mirror the server’s, so most mistakes never leave the page. */
function validate(values, mode) {
  const errors = {};
  if (mode === "register" && !values.name.trim()) errors.name = "Tell us your name.";
  if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) errors.email = "Enter an email like name@example.com.";
  if (mode === "register" && values.password.length < 10) errors.password = "Use at least 10 characters.";
  if (mode === "login" && !values.password) errors.password = "Enter your password.";
  return errors;
}

function AuthForm({ mode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [login, loginState] = useLoginMutation();
  const [register, registerState] = useRegisterMutation();
  const state = mode === "login" ? loginState : registerState;
  const passwordRef = useRef(null);

  // An email typed on the other form carries over when switching between them.
  const [values, setValues] = useState({ name: "", email: location.state?.email ?? "", password: "" });
  const [errors, setErrors] = useState({});
  const serverFields = fieldErrors(state.error);
  const set = (key) => (event) => {
    setValues((current) => ({ ...current, [key]: event.target.value }));
    // Typing again clears the last failure, so a stale message never lingers.
    if (state.isError) state.reset();
  };

  const query = params.toString() ? `?${params}` : "";
  const wrongCredentials = mode === "login" && state.error?.status === 401;
  const emailTaken = mode === "register" && state.error?.status === 409;

  async function onSubmit(event) {
    event.preventDefault();
    const found = validate(values, mode);
    setErrors(found);
    if (Object.keys(found).length) {
      event.currentTarget.querySelector(`[name="${Object.keys(found)[0]}"]`)?.focus();
      return;
    }
    try {
      if (mode === "login") await login({ email: values.email, password: values.password }).unwrap();
      else await register(values).unwrap();
      navigate(safeNext(params.get("next")), { replace: true });
    } catch (error) {
      // The message renders from the mutation state below. After a wrong
      // password, clear it and put the cursor back for the next try.
      if (mode === "login" && error?.status === 401) {
        setValues((current) => ({ ...current, password: "" }));
        passwordRef.current?.focus();
      }
    }
  }

  const failed = state.isError && !Object.keys(serverFields).length;

  return (
    <form onSubmit={onSubmit} noValidate className="stack">
      {mode === "register" && (
        <Field
          label="Your name"
          name="name"
          autoComplete="name"
          value={values.name}
          onChange={set("name")}
          error={errors.name ?? serverFields.name}
          maxLength={80}
        />
      )}
      <Field
        label="Email"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        value={values.email}
        onChange={set("email")}
        error={errors.email ?? serverFields.email ?? (wrongCredentials || emailTaken ? " " : undefined)}
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete={mode === "login" ? "current-password" : "new-password"}
        value={values.password}
        onChange={set("password")}
        ref={passwordRef}
        error={errors.password ?? serverFields.password ?? (wrongCredentials ? " " : undefined)}
        help={mode === "register" ? "At least 10 characters. A short phrase works well." : undefined}
      />
      {wrongCredentials && (
        <FormMessage>
          <strong>Wrong email or password.</strong> Check both and try again.{" "}
          <span className="form-message__next">
            No account with this email yet?{" "}
            <Link to={`/register${query}`} state={{ email: values.email }}>
              Create one
            </Link>
          </span>
        </FormMessage>
      )}
      {emailTaken && (
        <FormMessage>
          <strong>That email already has an account.</strong>{" "}
          <Link to={`/login${query}`} state={{ email: values.email }}>
            Sign in instead
          </Link>
        </FormMessage>
      )}
      {failed && !wrongCredentials && !emailTaken && <FormMessage>{errorMessage(state.error)}</FormMessage>}
      <button type="submit" className="btn btn--block" disabled={state.isLoading} aria-busy={state.isLoading || undefined}>
        {state.isLoading ? (mode === "login" ? "Signing in" : "Creating your account") : mode === "login" ? "Sign in" : "Create account"}
      </button>
      <p className="auth__switch">
        {mode === "login" ? (
          <>
            New here?{" "}
            <Link to={`/register${query}`} state={{ email: values.email }}>
              Create an account
            </Link>
          </>
        ) : (
          <>
            Have an account?{" "}
            <Link to={`/login${query}`} state={{ email: values.email }}>
              Sign in
            </Link>
          </>
        )}
      </p>
    </form>
  );
}

export function Login() {
  return (
    <AuthFrame title="Welcome back." lead="Your reports are where you left them.">
      <AuthForm mode="login" />
    </AuthFrame>
  );
}

export function Register() {
  return (
    <AuthFrame title="Make an account." lead="Reports are saved to it, so you can compare one posting with the next.">
      <AuthForm mode="register" />
    </AuthFrame>
  );
}
