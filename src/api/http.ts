import type { ApiClient, ApiRequest, ApiResponse, LoginArgs, LoginResult, SessionInfo } from './types';
import { DEFAULT_POSTURE, type PostureReport } from './posture';

const enc = new TextEncoder();
const toHex = (b: ArrayBuffer | Uint8Array) => [...(b instanceof Uint8Array ? b : new Uint8Array(b))].map((x) => x.toString(16).padStart(2, '0')).join('');
export const sha256 = async (s: string) => toHex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
export const randomHex = (n = 12) => toHex(crypto.getRandomValues(new Uint8Array(n)));

let fpCache: string | undefined;
export async function deviceFingerprint(): Promise<string> {
  fpCache ??= await sha256([navigator.userAgent, navigator.language, Intl.DateTimeFormat().resolvedOptions().timeZone, screen.width + 'x' + screen.height].join('|'));
  return fpCache;
}

async function signChallenge(jwk: JsonWebKey, data: string): Promise<string> {
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return toHex(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(data)));
}

function route(r: ApiRequest): { method: string; path: string; body?: unknown } {
  const base = `/api/${r.type === 'user' ? 'users' : r.type}`;
  const id = r.id ? `/${encodeURIComponent(r.id)}` : '';
  if (r.type === 'session') return { method: 'POST', path: '/auth/renew' };
  if (r.type === 'evidence') return { method: 'GET', path: r.payload?.verify ? '/api/evidence/verify' : '/api/evidence' };
  if (r.type === 'policy' && r.action === 'update') return { method: 'PATCH', path: `/api/policy/rules/${r.payload?.ruleId}`, body: { enabled: r.payload?.enabled } };
  switch (r.action) {
    case 'list':
      return { method: 'GET', path: base };
    case 'read':
      return { method: 'GET', path: r.type === 'policy' || r.type === 'monitor' ? base : base + id };
    case 'export':
      return { method: 'GET', path: `${base}/export` };
    case 'create':
      return { method: 'POST', path: base, body: r.payload };
    case 'update':
      return { method: 'PATCH', path: base + id, body: r.payload };
    case 'delete':
      return { method: 'DELETE', path: base + id };
    default:
      return { method: 'POST', path: `${base}${id}/${r.action}`, body: r.payload };
  }
}

/**
 * Talks to the real Host gateway over HTTPS. Every request carries the anti-replay envelope
 * (nonce + timestamp), the device fingerprint the token is bound to, and the device posture.
 */
export class HttpApiClient implements ApiClient {
  readonly mode = 'http' as const;
  private token?: string;
  private posture: PostureReport = DEFAULT_POSTURE;
  constructor(private baseUrl = import.meta.env.VITE_HOST_URL ?? '') {}

  setPosture(p: PostureReport) {
    this.posture = p;
  }

  private async envelope(): Promise<Record<string, string>> {
    return {
      'X-Nonce': randomHex(),
      'X-Timestamp': String(Date.now()),
      'X-Device-Fingerprint': await deviceFingerprint(),
      'X-Device-Posture': btoa(JSON.stringify(this.posture)),
    };
  }

  async login(a: LoginArgs): Promise<LoginResult> {
    if (!a.privateKeyJwk) return { ok: false, status: 400, code: 'NO_KEY', error: 'Private key (JWK) required', steps: [] };
    const nonce = randomHex();
    const ts = Date.now();
    const fp = await deviceFingerprint();
    const signature = await signChallenge(a.privateKeyJwk, `${a.userId}|${nonce}|${ts}|${fp}`);
    try {
      const res = await fetch(this.baseUrl + '/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: a.userId, nonce, ts, fp, signature, posture: a.posture }),
      });
      const body = (await res.json()) as LoginResult & { session?: SessionInfo };
      if (res.ok && body.session) this.token = body.session.token;
      return { ...body, ok: res.ok, status: res.status, steps: body.steps ?? [] };
    } catch {
      return { ok: false, status: 0, code: 'NETWORK', error: 'Host unreachable', steps: [] };
    }
  }

  async logout() {
    const t = this.token;
    this.token = undefined;
    if (t) await fetch(this.baseUrl + '/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${t}`, ...(await this.envelope()) } }).catch(() => undefined);
  }

  async request<T>(r: ApiRequest): Promise<ApiResponse<T>> {
    const t0 = performance.now();
    const { method, path, body } = route(r);
    try {
      const res = await fetch(this.baseUrl + path, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.token ?? ''}`, ...(await this.envelope()) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const json = (await res.json().catch(() => ({}))) as Partial<ApiResponse<T>>;
      return { ...json, ok: res.ok, status: res.status, latencyMs: Math.round(performance.now() - t0) };
    } catch {
      return { ok: false, status: 0, code: 'NETWORK', error: 'Host unreachable', latencyMs: Math.round(performance.now() - t0) };
    }
  }
}
