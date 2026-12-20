"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import useSWR, { mutate as mutateCache } from "swr";
import { useRouter } from "next/navigation";
import { getAuthAdapter, getAuthMode } from "@/lib/auth";
import { getMockData, getServerMockData } from "@/lib/api";
import type { AuthContext, AuthStatus, LoginCredentials, PasswordChangeInput } from "@/lib/auth";

interface AuthProviderValue {
  context: AuthContext | null;
  user: AuthContext["user"] | null;
  status: AuthStatus;
  expired: boolean;
  warning: boolean;
  mode: ReturnType<typeof getAuthMode>;
  login(credentials: LoginCredentials): Promise<AuthContext>;
  logout(): Promise<void>;
  refresh(): Promise<AuthContext | null>;
  changePassword(input: PasswordChangeInput): Promise<void>;
  dismissWarning(): void;
  keepAlive(): Promise<AuthContext | null>;
  impersonateRole(role: AuthContext["user"]["role"]): Promise<AuthContext>;
  stopImpersonating(): Promise<AuthContext>;
}

const AuthContextValue = createContext<AuthProviderValue | null>(null);
const adapter = getAuthAdapter();

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [expired, setExpired] = useState(false);
  const [warning, setWarning] = useState(false);
  const wasAuthenticated = useRef(false);
  const { data, isLoading, mutate } = useSWR<AuthContext | null>(
    "bms.suez-auth-session",
    () => adapter.getSession(),
    {
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
      shouldRetryOnError: false,
    },
  );

  useEffect(() => {
    if (data) wasAuthenticated.current = true;
  }, [data]);

  const syncAppCache = useCallback(async (authenticated: boolean) => {
    await mutateCache("biomed-data", authenticated ? getMockData() : getServerMockData(), {
      revalidate: false,
    });
    await mutateCache(
      "biomed-current-user",
      authenticated ? adapter.getSession().then((context) => context?.user ?? null) : null,
      { revalidate: false },
    );
  }, []);

  const refresh = useCallback(async () => {
    const next = await adapter.refresh();
    if (!next && wasAuthenticated.current) {
      wasAuthenticated.current = false;
      setExpired(true);
    } else if (next) {
      setExpired(false);
    }
    await mutate(next, { revalidate: false });
    await syncAppCache(Boolean(next));
    return next;
  }, [mutate, syncAppCache]);

  useEffect(() => {
    const unsubscribe = adapter.subscribe?.(() => {
      void refresh();
    });
    return unsubscribe;
  }, [refresh]);

  useEffect(() => {
    const handleUnauthorized = () => {
      void refresh();
    };
    window.addEventListener("app:session-expired", handleUnauthorized);
    return () => window.removeEventListener("app:session-expired", handleUnauthorized);
  }, [refresh]);

  useEffect(() => {
    if (!data) return;
    const idleDeadline = Date.parse(data.idleExpiresAt);
    const remaining = Math.max(0, idleDeadline - Date.now());
    const warningTimer = window.setTimeout(() => setWarning(true), Math.max(0, remaining - 60_000));
    const expiryTimer = window.setTimeout(async () => {
      const next = await adapter.getSession();
      await mutate(next, { revalidate: false });
      if (!next) setExpired(true);
    }, remaining);
    const onActivity = () => {
      setWarning(false);
      void adapter.touch?.().then(() => refresh());
    };
    window.addEventListener("pointerdown", onActivity, { passive: true });
    window.addEventListener("keydown", onActivity);
    return () => {
      window.clearTimeout(warningTimer);
      window.clearTimeout(expiryTimer);
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("keydown", onActivity);
    };
  }, [data, mutate, refresh]);

  const login = useCallback(
    async (credentials: LoginCredentials) => {
      const next = await adapter.login(credentials);
      wasAuthenticated.current = true;
      setExpired(false);
      setWarning(false);
      await mutate(next, { revalidate: false });
      await syncAppCache(true);
      return next;
    },
    [mutate, syncAppCache],
  );

  const logout = useCallback(async () => {
    wasAuthenticated.current = false;
    await adapter.logout();
    setExpired(false);
    setWarning(false);
    await mutate(null, { revalidate: false });
    await syncAppCache(false);
    await mutateCache(() => true, undefined, { revalidate: false });
    router.replace("/login");
  }, [mutate, router, syncAppCache]);

  const changePassword = useCallback(
    async (input: PasswordChangeInput) => {
      await adapter.changePassword(input);
      await refresh();
    },
    [refresh],
  );

  const keepAlive = useCallback(async () => {
    await adapter.touch?.();
    setWarning(false);
    return refresh();
  }, [refresh]);

  const impersonateRole = useCallback(
    async (role: AuthContext["user"]["role"]) => {
      if (!adapter.impersonateRole) throw new Error("Role simulation is unavailable.");
      const next = await adapter.impersonateRole(role);
      await mutateCache(() => true, undefined, { revalidate: false });
      await mutate(next, { revalidate: false });
      await syncAppCache(true);
      return next;
    },
    [mutate, syncAppCache],
  );

  const stopImpersonating = useCallback(async () => {
    if (!adapter.stopImpersonating) throw new Error("Role simulation is unavailable.");
    const next = await adapter.stopImpersonating();
    await mutateCache(() => true, undefined, { revalidate: false });
    await mutate(next, { revalidate: false });
    await syncAppCache(true);
    return next;
  }, [mutate, syncAppCache]);

  const value = useMemo<AuthProviderValue>(
    () => ({
      context: data ?? null,
      user: data?.user ?? null,
      status: isLoading ? "loading" : data ? "authenticated" : "unauthenticated",
      expired,
      warning,
      mode: getAuthMode(),
      login,
      logout,
      refresh,
      changePassword,
      dismissWarning: () => setWarning(false),
      keepAlive,
      impersonateRole,
      stopImpersonating,
    }),
    [
      data,
      isLoading,
      expired,
      warning,
      login,
      logout,
      refresh,
      changePassword,
      keepAlive,
      impersonateRole,
      stopImpersonating,
    ],
  );

  return <AuthContextValue.Provider value={value}>{children}</AuthContextValue.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContextValue);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}
