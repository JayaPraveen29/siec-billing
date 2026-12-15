// pages/AwaitingApproval/AwaitingApproval.jsx
// Shown to a signed-in user until a Director/Admin approves them.
// It updates by itself the moment the approval happens (live listener).
import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { requestAccessAgain } from "../../lib/users";
import { roleLabel } from "../../lib/permissions";
import "../Login/Login.css";

export default function AwaitingApproval() {
  const { user, profile, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const retry = async () => {
    setBusy(true); setErr("");
    try { await requestAccessAgain({ uid: user.uid, email: user.email, name: user.displayName }); }
    catch (e) { setErr(`${e.message}${e.code ? ` (${e.code})` : ""}`); }
    finally { setBusy(false); }
  };

  let title = "Awaiting approval";
  let body = "Your account has been created. A Director or Admin needs to approve it before you can use the app. This page will open automatically once you are approved.";
  let tone = "warn";

  if (!profile) {
    title = "Account not found";
    body = "There is no access record for this login. If you just signed up, wait a few seconds. Otherwise your account may have been removed — please contact a Director or Admin.";
    tone = "error";
  } else if (profile.status === "rejected") {
    title = "Request not approved";
    body = "Your access request was not approved. Please contact a Director or Admin.";
    tone = "error";
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <h1 className="auth-title">{title}</h1>
        <div className={`auth-msg ${tone}`}>{body}</div>
        <p className="auth-note">
          Signed in as <strong>{profile?.name || user?.email}</strong>
          {profile?.requestedRole && <> · requested role: {roleLabel(profile.requestedRole)}</>}
        </p>
        {err && <div className="auth-msg error">{err}</div>}
        <div className="auth-actions">
          {!profile && <button className="btn-primary" onClick={retry} disabled={busy}>{busy ? "Please wait…" : "Send my request again"}</button>}
          <button className="btn-secondary" onClick={logout}>Sign out</button>
        </div>
      </div>
    </div>
  );
}
