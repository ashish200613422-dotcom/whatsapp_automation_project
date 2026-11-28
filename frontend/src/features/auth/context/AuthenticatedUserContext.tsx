"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { apiRequest } from "../../../lib/api";

export type AuthenticatedUser = {
  _id: string;
  name: string;
  email: string;
  username?: string;
  profilePicture?: string | null;
  workspaceId?: string | null;
  workspaceRole?: string;
  availability?: string;
};

type AuthenticatedUserContextValue = {
  user: AuthenticatedUser | null;
  loading: boolean;
  refreshUser: () => Promise<AuthenticatedUser>;
};

const AuthenticatedUserContext = createContext<AuthenticatedUserContextValue | null>(null);

export function AuthenticatedUserProvider({ children, initialUser }: { children: ReactNode; initialUser: AuthenticatedUser }) {
  const [user, setUser] = useState<AuthenticatedUser | null>(initialUser);
  const [loading, setLoading] = useState(false);

  const refreshUser = useCallback(async () => {
    const result = await apiRequest("/api/auth/me");
    if (!result.user) throw new Error("Unable to load the authenticated user.");
    setUser(result.user as AuthenticatedUser);
    return result.user as AuthenticatedUser;
  }, []);

  return <AuthenticatedUserContext.Provider value={{ user, loading, refreshUser }}>{children}</AuthenticatedUserContext.Provider>;
}

export function useAuthenticatedUser() {
  const context = useContext(AuthenticatedUserContext);
  if (!context) throw new Error("useAuthenticatedUser must be used inside AuthenticatedUserProvider");
  return context;
}
