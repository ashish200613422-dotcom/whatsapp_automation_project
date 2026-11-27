import type { ReactNode } from "react";
import { WorkspaceAuthGuard } from "../../features/auth/components/WorkspaceAuthGuard";
import { AuthenticatedUserProvider } from "../../features/auth/context/AuthenticatedUserContext";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return <AuthenticatedUserProvider><WorkspaceAuthGuard>{children}</WorkspaceAuthGuard></AuthenticatedUserProvider>;
}
