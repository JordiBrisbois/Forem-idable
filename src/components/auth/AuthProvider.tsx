"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { fetchCurrentUser } from "@/lib/api/auth";
import { AuthUser } from "@/types/auth";

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  refresh: () => Promise<void>;
  setUser: (user: AuthUser | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  initialUser,
}: {
  children: React.ReactNode;
  /**
   * Session resolved by the root layout. When provided, the first render
   * already knows whether the visitor is signed in, so the server can render
   * the authenticated or anonymous UI directly and the client skips the
   * `/api/auth/me` round-trip. `undefined` keeps the old fetch-on-mount path.
   */
  initialUser?: AuthUser | null;
}) {
  const [user, setUser] = useState<AuthUser | null>(initialUser ?? null);
  const [isLoading, setIsLoading] = useState(initialUser === undefined);

  const refresh = async () => {
    setIsLoading(true);

    try {
      const { data } = await fetchCurrentUser();
      setUser(data.user ?? null);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (initialUser !== undefined) return;

    void (async () => {
      await refresh();
    })();
  }, [initialUser]);

  return (
    <AuthContext.Provider value={{ user, isLoading, refresh, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }

  return context;
}
