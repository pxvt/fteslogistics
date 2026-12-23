import { useCallback, useEffect, useState } from 'react';
import { api, type ApiRequest, type ApiResponse } from './api';
import { useAuth, usePosture } from './state';

/** Fetch through the Host. Re-runs when the request or the device posture changes. */
export function useQuery<T>(req: ApiRequest | null) {
  const { logout } = useAuth();
  const { posture } = usePosture();
  const [state, setState] = useState<{ loading: boolean; res?: ApiResponse<T> }>({ loading: !!req });
  const [n, setN] = useState(0);
  const key = JSON.stringify(req) + JSON.stringify(posture) + n;

  useEffect(() => {
    if (!req) return;
    let alive = true;
    setState((p) => ({ ...p, loading: true }));
    api.request<T>(req).then((res) => {
      if (!alive) return;
      if (res.status === 401) logout(res.code);
      setState({ loading: false, res });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { loading: state.loading, res: state.res, data: state.res?.ok ? state.res.data : undefined, reload: useCallback(() => setN((x) => x + 1), []) };
}

/** Mutations: keeps the last response so the UI can show the Host's decision (and why). */
export function useAction() {
  const { logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<ApiResponse | null>(null);
  const run = useCallback(
    async <T = unknown>(req: ApiRequest) => {
      setBusy(true);
      const res = await api.request<T>(req);
      if (res.status === 401) logout(res.code);
      setLast(res);
      setBusy(false);
      return res;
    },
    [logout],
  );
  return { run, busy, last, clear: () => setLast(null) };
}

export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
