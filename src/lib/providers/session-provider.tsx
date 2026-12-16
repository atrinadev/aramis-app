"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { authApi } from "@/lib/auth/api";
import {
  normalizeSession,
  type AuthUser,
  type LoginMode,
  type Role,
  type Session,
} from "@/lib/auth/types";

const SESSION_KEY = "aramis.session.v2";
const PENDING_KEY = "aramis.pending.v2";

type AuthState = {
  ready: boolean;
  session: Session | null;
  /** Identity established by step 1 of the login flow. */
  pendingUser: AuthUser | null;
  isSigningIn: boolean;
  error: string | null;
  signIn: (input: { phone: string; secret: string; mode: LoginMode }) => Promise<boolean>;
  enter: (clinicId: string, role: Role) => Promise<boolean>;
  switchRole: (role: Role) => Promise<void>;
  signOut: () => void;
};

const AuthContext = createContext<AuthState | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [pendingUser, setPendingUser] = useState<AuthUser | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const rawSession = localStorage.getItem(SESSION_KEY);
      const rawPending = sessionStorage.getItem(PENDING_KEY);
      if (rawSession) setSession(normalizeSession(JSON.parse(rawSession) as Session));
      if (rawPending) setPendingUser(JSON.parse(rawPending) as AuthUser);
    } catch {
      // Corrupted storage is recoverable: start from a clean state.
    }
    setReady(true);
  }, []);

  const signIn = useCallback(async (input: { phone: string; secret: string; mode: LoginMode }) => {
    setIsSigningIn(true);
    setError(null);
    try {
      const user = await authApi.signIn(input);
      setPendingUser(user);
      sessionStorage.setItem(PENDING_KEY, JSON.stringify(user));
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ورود ناموفق بود.");
      return false;
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const enter = useCallback(
    async (clinicId: string, role: Role) => {
      if (!pendingUser) {
        setError("ابتدا وارد حساب کاربری شوید.");
        return false;
      }
      setIsSigningIn(true);
      setError(null);
      try {
        const next = await authApi.createSession(pendingUser, clinicId, role);
        setSession(next);
        localStorage.setItem(SESSION_KEY, JSON.stringify(next));
        sessionStorage.removeItem(PENDING_KEY);
        setPendingUser(null);
        return true;
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "ورود به کلینیک ناموفق بود.");
        return false;
      } finally {
        setIsSigningIn(false);
      }
    },
    [pendingUser],
  );

  const switchRole = useCallback(
    async (role: Role) => {
      if (!session) return;
      const next = await authApi.createSession(session.user, session.clinic.id, role);
      setSession(next);
      localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    },
    [session],
  );

  const signOut = useCallback(() => {
    setSession(null);
    setPendingUser(null);
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(PENDING_KEY);
  }, []);

  const value = useMemo<AuthState>(
    () => ({ ready, session, pendingUser, isSigningIn, error, signIn, enter, switchRole, signOut }),
    [ready, session, pendingUser, isSigningIn, error, signIn, enter, switchRole, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useSession() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useSession must be used inside <SessionProvider>");
  return context;
}
