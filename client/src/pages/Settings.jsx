import { useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router";
import {
  apiSlice,
  errorMessage,
  fieldErrors,
  useChangePasswordMutation,
  useDeleteAccountMutation,
  useSignOutEverywhereMutation,
  useUpdateProfileMutation,
} from "../api/api";
import { Field, FormMessage } from "../components/Field";
import { useSession } from "../lib/session";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { formatDate } from "../lib/format";
import { clearLastResume } from "../lib/lastResume";

function Saved({ show, children }) {
  return (
    <p className="saved" role="status">
      {show ? children : ""}
    </p>
  );
}

function Profile({ user }) {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [currentPassword, setCurrentPassword] = useState("");
  const [update, { isLoading, isError, isSuccess, error, reset }] = useUpdateProfileMutation();
  const emailChanged = email.trim().toLowerCase() !== user.email;
  const fields = fieldErrors(error);
  const unchanged = name.trim() === user.name && !emailChanged;

  async function onSubmit(event) {
    event.preventDefault();
    try {
      await update({
        name: name.trim(),
        email: email.trim(),
        ...(emailChanged ? { currentPassword } : {}),
      }).unwrap();
      setCurrentPassword("");
    } catch {
      // Rendered below.
    }
  }

  return (
    <form className="setting" onSubmit={onSubmit} onChange={() => isSuccess && reset()} noValidate>
      <div className="setting__head">
        <h2>Profile</h2>
        <p>Member since {formatDate(user.createdAt)}.</p>
      </div>
      <div className="setting__body stack">
        <Field label="Name" name="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={fields.name} maxLength={80} />
        <Field label="Email" name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={fields.email} />
        {emailChanged && (
          <Field
            label="Current password"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            error={fields.currentPassword}
            help="Needed to change the address you sign in with."
          />
        )}
        {isError && !Object.keys(fields).length && <FormMessage>{errorMessage(error)}</FormMessage>}
        <div className="setting__actions">
          <button type="submit" className="btn btn--quiet" disabled={isLoading || unchanged} aria-busy={isLoading || undefined}>
            {isLoading ? "Saving" : "Save profile"}
          </button>
          <Saved show={isSuccess}>Profile saved.</Saved>
        </div>
      </div>
    </form>
  );
}

function Password() {
  const [values, setValues] = useState({ currentPassword: "", newPassword: "" });
  const [localError, setLocalError] = useState("");
  const [change, { isLoading, isError, isSuccess, error, reset }] = useChangePasswordMutation();
  const fields = fieldErrors(error);

  async function onSubmit(event) {
    event.preventDefault();
    setLocalError("");
    if (values.newPassword.length < 10) return setLocalError("Use at least 10 characters.");
    try {
      await change(values).unwrap();
      setValues({ currentPassword: "", newPassword: "" });
    } catch {
      // Rendered below.
    }
  }

  return (
    <form className="setting" onSubmit={onSubmit} onChange={() => isSuccess && reset()} noValidate>
      <div className="setting__head">
        <h2>Password</h2>
        <p>Changing it signs out every other device.</p>
      </div>
      <div className="setting__body stack">
        <Field
          label="Current password"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          value={values.currentPassword}
          onChange={(e) => setValues({ ...values, currentPassword: e.target.value })}
          error={fields.currentPassword}
        />
        <Field
          label="New password"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          value={values.newPassword}
          onChange={(e) => setValues({ ...values, newPassword: e.target.value })}
          error={localError || fields.newPassword}
          help="At least 10 characters."
        />
        {isError && !Object.keys(fields).length && <FormMessage>{errorMessage(error)}</FormMessage>}
        <div className="setting__actions">
          <button type="submit" className="btn btn--quiet" disabled={isLoading} aria-busy={isLoading || undefined}>
            {isLoading ? "Changing" : "Change password"}
          </button>
          <Saved show={isSuccess}>Password changed. Other devices are signed out.</Saved>
        </div>
      </div>
    </form>
  );
}

function Sessions() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [signOutEverywhere, { isLoading, isError, error }] = useSignOutEverywhereMutation();

  async function onClick() {
    try {
      await signOutEverywhere().unwrap();
      clearLastResume();
      dispatch(apiSlice.util.resetApiState());
      navigate("/login", { replace: true });
    } catch {
      // Rendered below.
    }
  }

  return (
    <div className="setting">
      <div className="setting__head">
        <h2>Sessions</h2>
        <p>Lost a laptop, or signed in somewhere shared?</p>
      </div>
      <div className="setting__body">
        <button type="button" className="btn btn--quiet" onClick={onClick} disabled={isLoading} aria-busy={isLoading || undefined}>
          {isLoading ? "Signing out" : "Sign out everywhere"}
        </button>
        {isError && <FormMessage>{errorMessage(error)}</FormMessage>}
      </div>
    </div>
  );
}

function DeleteAccount() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [remove, { isLoading, isError, error }] = useDeleteAccountMutation();
  const fields = fieldErrors(error);

  async function onSubmit(event) {
    event.preventDefault();
    try {
      await remove({ currentPassword }).unwrap();
      clearLastResume();
      dispatch(apiSlice.util.resetApiState());
      navigate("/", { replace: true });
    } catch {
      // Rendered below.
    }
  }

  return (
    <form className="setting setting--danger" onSubmit={onSubmit} noValidate>
      <div className="setting__head">
        <h2>Delete account</h2>
        <p>Removes your account and every report in it. This can&rsquo;t be undone.</p>
      </div>
      <div className="setting__body stack">
        <Field
          label="Current password"
          name="deletePassword"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          error={fields.currentPassword}
        />
        <label className="check">
          <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
          <span>I understand my reports will be deleted too.</span>
        </label>
        {isError && !Object.keys(fields).length && <FormMessage>{errorMessage(error)}</FormMessage>}
        <div className="setting__actions">
          <button
            type="submit"
            className="btn btn--danger-solid"
            disabled={!confirmed || !currentPassword || isLoading}
            aria-busy={isLoading || undefined}
          >
            {isLoading ? "Deleting" : "Delete my account"}
          </button>
        </div>
      </div>
    </form>
  );
}

export default function Settings() {
  useDocumentTitle("Settings");
  const { user } = useSession();
  return (
    <div className="screen">
      <div className="screen__head">
        <h1>Settings</h1>
      </div>
      <Profile key={user.id} user={user} />
      <Password />
      <Sessions />
      <DeleteAccount />
    </div>
  );
}
