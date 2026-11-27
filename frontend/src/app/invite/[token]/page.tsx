"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiRequest } from "../../../lib/api";

type Invitation = { email: string; role: string; workspaceName: string; expiresAt: string };

export default function AcceptWorkspaceInvitationPage() {
  return <Suspense fallback={<main className="auth-page"><section className="auth-card"><p>Loading invitation…</p></section></main>}><InvitationForm /></Suspense>;
}

function InvitationForm() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let mounted = true;
    apiRequest(`/api/team/invitations/${encodeURIComponent(token)}`).then((result) => {
      if (mounted) setInvitation(result.invitation);
    }).catch((err) => { if (mounted) setError(err instanceof Error ? err.message : "Invitation is invalid or expired."); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [token]);

  async function accept(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true); setError("");
    try {
      await apiRequest(`/api/team/invitations/${encodeURIComponent(token)}/accept`, { method: "POST", body: JSON.stringify({ name, username, password }) });
      router.push("/login?invited=1");
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to accept invitation."); }
    finally { setSaving(false); }
  }

  return <main className="auth-page"><section className="auth-card"><span className="eyebrow">WORKSPACE INVITATION</span><h1>Join your team</h1>{loading ? <p>Checking invitation…</p> : invitation ? <><p>You were invited to <b>{invitation.workspaceName}</b> as a {invitation.role}.</p><form className="form" onSubmit={accept}><label>Email<input type="email" value={invitation.email} readOnly /></label><label>Your name<input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} /></label><label>Username<input required minLength={3} maxLength={30} value={username} onChange={(event) => setUsername(event.target.value)} /></label><label>Password<input type="password" required minLength={8} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} /></label>{error && <div className="notice" role="alert">{error}</div>}<button className="button button-primary" disabled={saving}>{saving ? "Joining…" : "Accept invitation"}</button></form></> : <div className="notice" role="alert">{error || "Invitation is invalid or expired."}</div>}</section></main>;
}
