"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuthenticatedUser } from "../context/AuthenticatedUserContext";

export function WorkspaceAuthGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [googleLinked, setGoogleLinked] = useState(false);
  const { user, loading } = useAuthenticatedUser();

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    if (query.get("googleLinked") === "1") {
      setGoogleLinked(true);
      query.delete("googleLinked");
      const remaining = query.toString();
      window.history.replaceState({}, "", `${window.location.pathname}${remaining ? `?${remaining}` : ""}`);
    }
    if (!loading && !user) router.replace("/login");
  }, [router, loading, user]);

  if (loading || !user) {
    return <main className="auth-guard-loading" role="status" aria-live="polite">Checking your workspace session…</main>;
  }

  return (
    <>
      {googleLinked && (
        <p role="status" aria-live="polite" className="google-link-success">
          Google was linked to your Loopline account successfully.
        </p>
      )}
      {children}
    </>
  );
}
