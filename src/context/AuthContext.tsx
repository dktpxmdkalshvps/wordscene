import React, { createContext, useContext, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { authClient } from '../lib/authClient';
import type { AccountProgress } from '../lib/accountProgress';

export const GUEST_IMPORT_KEY = 'ws_pending_guest_import';
export const GUEST_SNAPSHOT_KEY = 'ws_pending_guest_snapshot';
type AuthState = {
  session: Session | null; ready: boolean; busy: boolean; error: string | null;
  configured: boolean; signIn: (snapshot?: AccountProgress) => Promise<void>; signOut: () => Promise<void>;
};
const AuthContext = createContext<AuthState | null>(null);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!authClient);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!authClient) return;
    let active = true;
    const { data: { subscription } } = authClient.auth.onAuthStateChange((_event, next) => {
      if (active) { setSession(next); setReady(true); }
    });
    authClient.auth.getSession().then(({ data, error: failure }) => {
      if (!active) return;
      setSession(data.session);
      if (failure) setError('로그인을 확인하지 못했어요. 다시 시도해 주세요.');
      setReady(true);
      const url = new URL(window.location.href);
      if (url.searchParams.has('error')) {
        sessionStorage.removeItem(GUEST_IMPORT_KEY);
        sessionStorage.removeItem(GUEST_SNAPSHOT_KEY);
        setError('구글 로그인이 취소되었거나 완료되지 않았어요. 다시 시도해 주세요.');
      }
      for (const name of ['code', 'error', 'error_code', 'error_description']) url.searchParams.delete(name);
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }).catch(() => {
      if (active) { setReady(true); setError('로그인을 확인하지 못했어요. 다시 시도해 주세요.'); }
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  const signIn = async (snapshot?: AccountProgress) => {
    if (!authClient || busy) return;
    setBusy(true); setError(null);
    try {
      // Same-tab OAuth preserves this intent; a random signed-in visit must not import guest data.
      sessionStorage.setItem(GUEST_IMPORT_KEY, 'yes');
      if (snapshot) sessionStorage.setItem(GUEST_SNAPSHOT_KEY, JSON.stringify(snapshot));
      else sessionStorage.removeItem(GUEST_SNAPSHOT_KEY);
      const { error: failure } = await authClient.auth.signInWithOAuth({
        provider: 'google', options: { redirectTo: window.location.origin + window.location.pathname },
      });
      if (failure) throw failure;
    } catch {
      sessionStorage.removeItem(GUEST_IMPORT_KEY);
      sessionStorage.removeItem(GUEST_SNAPSHOT_KEY);
      setError('구글 로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally { setBusy(false); }
  };
  const signOut = async () => {
    if (!authClient || busy) return;
    setBusy(true); setError(null);
    try {
      const { error: failure } = await authClient.auth.signOut({ scope: 'local' });
      if (failure) throw failure;
      sessionStorage.removeItem(GUEST_IMPORT_KEY);
      sessionStorage.removeItem(GUEST_SNAPSHOT_KEY);
    } catch { setError('로그아웃하지 못했어요. 다시 시도해 주세요.'); }
    finally { setBusy(false); }
  };
  return <AuthContext.Provider value={{ session, ready, busy, error, configured: Boolean(authClient), signIn, signOut }}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
};
