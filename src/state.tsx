import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, DEFAULT_POSTURE, envFromPosture, type LoginResult, type PostureReport } from './api';
import { evaluate } from './core/engine';
import type { Action, Environment, ResourceAttrs, ResourceType, Subject } from './core/types';

/* ---------------- Device posture (sent to the Host with every request) ---------------- */
interface PostureCtx {
  posture: PostureReport;
  setPosture: (p: Partial<PostureReport>) => void;
  env: Environment;
}
const PCtx = createContext<PostureCtx>(null as never);
export function PostureProvider({ children }: { children: ReactNode }) {
  const [posture, set] = useState<PostureReport>(DEFAULT_POSTURE);
  api.setPosture(posture); // synchronous, so child effects always send the current posture
  const value = useMemo(() => ({ posture, setPosture: (p: Partial<PostureReport>) => set((x) => ({ ...x, ...p })), env: envFromPosture(posture) }), [posture]);
  return <PCtx.Provider value={value}>{children}</PCtx.Provider>;
}
export const usePosture = () => useContext(PCtx);

/* ---------------- Session ---------------- */
interface AuthCtx {
  user: Subject | null;
  expiresAt: number;
  riskScore: number;
  notice: string | null;
  login: (userId: string, key?: JsonWebKey) => Promise<LoginResult>;
  logout: (reason?: string) => void;
  renew: () => Promise<void>;
}
const ACtx = createContext<AuthCtx>(null as never);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { posture } = usePosture();
  const [s, setS] = useState<{ user: Subject; expiresAt: number; riskScore: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const logout = useCallback((reason?: string) => {
    void api.logout();
    setS(null);
    setNotice(reason ?? null);
  }, []);

  const login = useCallback(
    async (userId: string, key?: JsonWebKey) => {
      const res = await api.login({ userId, posture, privateKeyJwk: key });
      if (res.ok && res.session) {
        setS({ user: res.session.subject, expiresAt: res.session.expiresAt, riskScore: res.session.riskScore });
        setNotice(null);
      }
      return res;
    },
    [posture],
  );

  const renew = useCallback(async () => {
    const r = await api.request<{ expiresAt: number }>({ action: 'create', type: 'session' });
    if (r.ok && r.data) setS((x) => (x ? { ...x, expiresAt: r.data!.expiresAt } : x));
    else logout(r.code ?? 'RENEW_FAILED');
  }, [logout]);

  useEffect(() => {
    if (!s) return;
    const t = setInterval(() => Date.now() > s.expiresAt && logout('TOKEN_EXPIRED'), 1000);
    return () => clearInterval(t);
  }, [s, logout]);

  const value: AuthCtx = { user: s?.user ?? null, expiresAt: s?.expiresAt ?? 0, riskScore: s?.riskScore ?? 0, notice, login, logout, renew };
  return <ACtx.Provider value={value}>{children}</ACtx.Provider>;
}
export const useAuth = () => useContext(ACtx);

/** UX hint only (hide buttons/menus). The Host stays the single authoritative PEP. */
export function useCan() {
  const { user } = useAuth();
  const { env } = usePosture();
  return useCallback(
    (type: ResourceType, action: Action, resource: ResourceAttrs = { type }) =>
      !!user && evaluate({ subject: user, action, resource: { ...resource, type }, env }).effect === 'ALLOW',
    [user, env],
  );
}
