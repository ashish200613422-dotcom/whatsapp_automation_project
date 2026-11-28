import type { ReactNode } from "react";
import { Suspense } from "react";
import { WorkspaceAuthGuard } from "../../features/auth/components/WorkspaceAuthGuard";
import { AuthenticatedUserProvider } from "../../features/auth/context/AuthenticatedUserContext";
import { AuthenticatedWorkspace } from "../../features/auth/components/AuthenticatedWorkspace";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<WorkspaceLoading />}>
      <AuthenticatedWorkspace>
        {(user) => (
          <AuthenticatedUserProvider initialUser={user}>
            <WorkspaceAuthGuard>{children}</WorkspaceAuthGuard>
          </AuthenticatedUserProvider>
        )}
      </AuthenticatedWorkspace>
    </Suspense>
  );
}

function WorkspaceLoading() {
  return (
    <main className="app-shell" aria-busy="true" aria-live="polite">
      <aside className="sidebar" aria-hidden="true">
        <div className="brand">loopline</div>
        <div className="nav-caption">WORKSPACE</div>
        <div className="auth-guard-loading">Loading your workspace…</div>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <div className="crumb"><span>Workspace</span></div>
          <span className="demo-dot">Secure session</span>
        </header>
        <section className="content" role="status">
          <p className="eyebrow">LOOPLINE WORKSPACE</p>
          <h1>Loading your workspace</h1>
          <p>Checking your secure session before opening your settings.</p>
          <div className="panel">Your workspace is almost ready…</div>
        </section>
      </div>
    </main>
  );
}
