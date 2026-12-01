import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { hasMarketplaceAccess } from "@/lib/campus";

export type Profile = Tables<"profiles">;

interface AuthState {
  ready: boolean;
  session: Session | null;
  profile: Profile | null;
  isAdmin: boolean;
  hasMarketplaceAccess: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const load = useCallback(async (s: Session | null) => {
    let activeSession = s;
    if (activeSession && typeof window !== "undefined") {
      const pendingCollege = window.sessionStorage.getItem("campusswap:signup-college");
      if (pendingCollege) {
        window.sessionStorage.removeItem("campusswap:signup-college");
        const { error } = await supabase.auth.updateUser({ data: { college_name: pendingCollege } });
        if (error) console.error("Could not save the selected college after sign-in.", error);
        const { data } = await supabase.auth.getSession();
        activeSession = data.session ?? activeSession;
      }
    }
    setSession(activeSession);
    if (!activeSession) {
      setProfile(null);
      setIsAdmin(false);
      setReady(true);
      return;
    }
    const [{ data: p }, { data: roles }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", activeSession.user.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", activeSession.user.id),
    ]);
    setProfile(p ?? null);
    setIsAdmin(!!roles?.some((r) => r.role === "admin"));
    setReady(true);
  }, []);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "TOKEN_REFRESHED") {
        setSession(s);
        return;
      }
      // Defer DB calls out of the auth callback to avoid deadlocks.
      setTimeout(() => void load(s), 0);
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        void router.invalidate();
        if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
      }
    });
    void supabase.auth.getSession().then(({ data }) => load(data.session));
    return () => sub.subscription.unsubscribe();
  }, [load, router, queryClient]);

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    await load(data.session);
  }, [load]);

  const signOut = useCallback(async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await router.navigate({ to: "/auth", search: { redirect: "/explore" }, replace: true });
  }, [queryClient, router]);

  return (
    <AuthContext.Provider
      value={{ ready, session, profile, isAdmin, hasMarketplaceAccess: hasMarketplaceAccess(profile?.account_status), refresh, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
