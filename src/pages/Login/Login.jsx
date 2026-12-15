// pages/Login/Login.jsx — Sign in / Sign up (one screen, two tabs)
import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { requestAccess } from "../../lib/users";
import { ROLES, roleLabel } from "../../lib/permissions";
import "./Login.css";

function friendly(err) {
  switch (err?.code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Wrong email or password.";
    case "auth/email-already-in-use": return "An account with this email already exists. Please sign in.";
    case "auth/weak-password": return "Password must be at least 6 characters.";
    case "auth/invalid-email": return "That email address is not valid.";
    case "auth/too-many-requests": return "Too many attempts. Please wait a bit and try again.";
    case "auth/operation-not-allowed": return "Email/Password sign-in is not enabled in the Firebase console (Authentication > Sign-in method).";
    case "permission-denied":
      return "Firestore refused the request. Check that firestore.rules is published in the Firebase console.";
    case "unavailable":
      return "Cannot reach Firestore. Check your internet connection and that the Firestore database has been created.";
    default:
      return `${err?.message || "Something went wrong."}${err?.code ? ` (${err.code})` : ""}`;
  }
}

export default function Login() {
  const { login } = useAuth();
  const [mode, setMode] = useState("signin"); // "signin" | "signup"
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "", role: "Employee" });
  const [error, setError] = useState(() => {
    // a sign-up that failed after the login was created: show why
    try {
      const saved = sessionStorage.getItem("signupError");
      if (!saved) return "";
      sessionStorage.removeItem("signupError");
      return `Sign-up could not be completed. ${friendly(JSON.parse(saved))}`;
    } catch { return ""; }
  });
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (mode === "signup") {
      if (!form.name.trim()) return setError("Please enter your name.");
      if (form.password !== form.confirm) return setError("Passwords do not match.");
    }
    setBusy(true);
    try {
      if (mode === "signin") await login(form.email, form.password);
      else await requestAccess({ name: form.name, email: form.email, password: form.password, role: form.role });
      // On success, AuthContext updates and App swaps the screen.
    } catch (err) {
      setError(friendly(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-brand">
          <svg width="22" height="22" viewBox="0 0 32 32" className="auth-brand-icon">
            <path d="M4 8H28V12H18V20H28V24H4V20H14V12H4Z" fill="currentColor" />
          </svg>
          <span>PO DATA</span>
        </div>
        <h1 className="auth-title">{mode === "signin" ? "Welcome back" : "Request an account"}</h1>
        <p className="auth-sub">
          {mode === "signin" ? "Sign in to continue." : "A Director or Admin will review your request."}
        </p>

        <div className="auth-tabs">
          <button type="button" className={`auth-tab ${mode === "signin" ? "active" : ""}`} onClick={() => { setMode("signin"); setError(""); }}>Sign in</button>
          <button type="button" className={`auth-tab ${mode === "signup" ? "active" : ""}`} onClick={() => { setMode("signup"); setError(""); }}>Sign up</button>
        </div>

        {error && <div className="auth-msg error">{error}</div>}

        {mode === "signup" && (
          <label className="auth-field"><span className="field-label">Full name</span>
            <input className="input" value={form.name} onChange={set("name")} autoComplete="name" required />
          </label>
        )}
        <label className="auth-field"><span className="field-label">Email</span>
          <input className="input" type="email" value={form.email} onChange={set("email")} autoComplete="email" required />
        </label>
        <label className="auth-field"><span className="field-label">Password</span>
          <input className="input" type="password" value={form.password} onChange={set("password")} autoComplete={mode === "signin" ? "current-password" : "new-password"} required minLength={6} />
        </label>
        {mode === "signup" && (
          <>
            <label className="auth-field"><span className="field-label">Confirm password</span>
              <input className="input" type="password" value={form.confirm} onChange={set("confirm")} autoComplete="new-password" required />
            </label>
            <label className="auth-field"><span className="field-label">Role you are requesting</span>
              <select className="input" value={form.role} onChange={set("role")}>
                {ROLES.filter((r) => r !== "Admin").map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}
              </select>
            </label>
          </>
        )}

        <button className="btn-primary auth-submit" type="submit" disabled={busy}>
          {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
        </button>
      </form>
    </div>
  );
}
