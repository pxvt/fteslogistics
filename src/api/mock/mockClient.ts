import { maskRow, toAttrs } from '../../core/attrs';
import { DEMO_USERS } from '../../core/directory';
import { evaluate } from '../../core/engine';
import { POLICY_VERSION, RULES } from '../../core/policies';
import type { Decision, ResourceAttrs, Subject } from '../../core/types';
import { randomHex, sha256 } from '../http';
import { DEFAULT_POSTURE, envFromPosture, type PostureReport } from '../posture';
import type { ApiClient, ApiRequest, ApiResponse, LoginArgs, LoginResult } from '../types';
import { seed, type DataType, type Row } from './seed';

const TTL = 5 * 60_000;
const DATA: string[] = ['shipment', 'order', 'inventory', 'vehicle', 'supplier'];
const delay = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const PREFIX: Record<string, string> = { shipment: 'SHP', order: 'PO', inventory: 'SKU', vehicle: 'VH', supplier: 'SUP' };

/**
 * DEV-ONLY stand-in for the Host so the UI can run without the lab. It returns the same response
 * envelope as the real Host (docs/API.md) but implements no gateway, blockchain or hashing logic of its own
 * beyond sample data. Replace by setting VITE_API_MODE=http.
 */
export class MockApiClient implements ApiClient {
  readonly mode = 'mock' as const;
  private posture: PostureReport = DEFAULT_POSTURE;
  private tables = seed();
  private sessions = new Map<string, { subject: Subject; expiresAt: number }>();
  private revoked = new Set<string>();
  private disabled = new Set<string>();
  private version = POLICY_VERSION;
  private log: Record<string, unknown>[] = [];
  private stats = { requests: 0, allowed: 0, denied: 0 };

  setPosture(p: PostureReport) {
    this.posture = p;
  }
  private token?: string;

  private opts() {
    return { rules: RULES.filter((r) => !this.disabled.has(r.id)), version: this.version };
  }

  private async audit(s: Subject, resource: string, action: string, d: Decision) {
    const prev = (this.log.at(-1)?.hash as string) ?? '0'.repeat(64);
    const rec = { evidence_id: crypto.randomUUID(), timestamp: new Date().toISOString(), host_id: 'mock-host', subject: (await sha256(s.id)).slice(0, 16), resource, action, decision: d.effect, policy_version: d.policyVersion, prev_hash: prev, status: 'mock' } as Record<string, unknown>;
    rec.hash = await sha256(JSON.stringify(rec));
    this.log.push(rec);
    return rec.evidence_id as string;
  }

  async login(a: LoginArgs): Promise<LoginResult> {
    await delay(200);
    const steps = [
      { id: 'precheck', ok: true, detail: 'mock: rate limit / nonce OK' },
      { id: 'chain', ok: true as boolean | null, detail: 'mock: identity registered' },
      { id: 'policy', ok: null as boolean | null, detail: '' },
      { id: 'evidence', ok: null as boolean | null, detail: '' },
      { id: 'token', ok: null as boolean | null, detail: '' },
    ];
    const subject = DEMO_USERS.find((u) => u.id === a.userId);
    if (!subject || this.revoked.has(a.userId)) {
      steps[1] = { id: 'chain', ok: false, detail: subject ? 'IDENTITY_REVOKED' : 'UNKNOWN_IDENTITY' };
      return { ok: false, status: 401, code: subject ? 'IDENTITY_REVOKED' : 'UNKNOWN_IDENTITY', error: 'Identity rejected', steps };
    }
    const env = envFromPosture(a.posture);
    const decision = evaluate({ subject, action: 'create', resource: { type: 'session' }, env }, this.opts());
    steps[2] = { id: 'policy', ok: decision.effect === 'ALLOW', detail: `policy_version ${decision.policyVersion}` };
    const evidenceId = await this.audit(subject, '/api/session', 'CREATE', decision);
    steps[3] = { id: 'evidence', ok: true, detail: evidenceId.slice(0, 8) };
    if (decision.effect === 'DENY') return { ok: false, status: 403, code: 'POLICY_DENY', error: 'Denied by policy', decision, steps, evidenceId };
    const token = 'mock_' + randomHex(12);
    const expiresAt = Date.now() + TTL;
    this.sessions.set(token, { subject, expiresAt });
    this.token = token;
    steps[4] = { id: 'token', ok: true, detail: 'TTL 5 min' };
    return { ok: true, status: 200, session: { token, expiresAt, subject, riskScore: env.riskScore }, decision, steps, evidenceId };
  }

  async logout() {
    if (this.token) this.sessions.delete(this.token);
    this.token = undefined;
  }

  async request<T>(r: ApiRequest): Promise<ApiResponse<T>> {
    const t0 = performance.now();
    await delay();
    this.stats.requests++;
    const res = await this.handle(r);
    if (res.status === 403) this.stats.denied++;
    else if (res.status < 300) this.stats.allowed++;
    return { ...res, ok: res.status < 300, latencyMs: Math.round(performance.now() - t0) } as ApiResponse<T>;
  }

  private async handle(r: ApiRequest): Promise<Omit<ApiResponse, 'ok' | 'latencyMs'>> {
    const sess = this.token ? this.sessions.get(this.token) : undefined;
    if (!sess) return { status: 401, code: 'TOKEN_INVALID', error: 'No valid session' };
    if (sess.expiresAt <= Date.now()) return { status: 401, code: 'TOKEN_EXPIRED', error: 'Token expired' };
    if (this.revoked.has(sess.subject.id)) return { status: 403, code: 'IDENTITY_REVOKED', error: 'Identity revoked' };
    const s = sess.subject;
    const env = envFromPosture(this.posture);
    const ev = (res: ResourceAttrs, action = r.action) => evaluate({ subject: s, action, resource: res, env }, this.opts());
    const deny = async (d: Decision, id?: string) => ({ status: 403, code: 'POLICY_DENY', error: 'Denied by policy', decision: d, evidenceId: await this.audit(s, `/api/${r.type}${id ? '/' + id : ''}`, r.action.toUpperCase(), d) });
    const ok = async (d: Decision, data: unknown, extra: object = {}) => ({ status: 200, decision: d, data, evidenceId: await this.audit(s, `/api/${r.type}${r.id ? '/' + r.id : ''}`, r.action.toUpperCase(), d), ...extra });

    if (r.type === 'session') {
      const d = ev({ type: 'session' }, 'create');
      if (d.effect === 'DENY') return deny(d);
      sess.expiresAt = Date.now() + TTL;
      return ok(d, { expiresAt: sess.expiresAt });
    }

    if (DATA.includes(r.type)) {
      const t = this.tables[r.type as DataType];
      const base = ev({ type: r.type });
      if (base.effect === 'DENY' && r.action !== 'create' && !r.id) return deny(base);
      if (r.action === 'list' || r.action === 'export') {
        let hidden = 0;
        const rows: Row[] = [];
        for (const row of t) {
          const d = ev(toAttrs(r.type, row), 'read');
          if (d.effect === 'ALLOW') rows.push(maskRow(row, d.maskFields) as Row);
          else hidden++;
        }
        return ok(base, rows, { hidden });
      }
      if (r.action === 'create') {
        const row = { sensitivity: 'internal', partnerOrg: s.orgType === 'external' ? s.org : 'FTES', ...r.payload, createdBy: s.id, id: `${PREFIX[r.type]}-${Math.floor(Math.random() * 9000 + 1000)}` } as Row;
        const d = ev(toAttrs(r.type, row));
        if (d.effect === 'DENY') return deny(d);
        t.unshift(row);
        return { ...(await ok(d, maskRow(row, d.maskFields))), status: 201 };
      }
      const row = t.find((x) => x.id === r.id);
      if (!row) return { status: 404, code: 'NOT_FOUND', error: 'Not found' };
      const d = ev(toAttrs(r.type, row));
      if (d.effect === 'DENY') return deny(d, r.id);
      if (r.action === 'delete') t.splice(t.indexOf(row), 1);
      else if (r.action === 'approve') Object.assign(row, { status: 'APPROVED', approvedBy: s.id });
      else if (r.action === 'dispatch') Object.assign(row, { status: 'IN_TRANSIT', events: [...((row.events as unknown[]) ?? []), { ts: new Date().toISOString().slice(0, 16), text: `Dispatched by ${s.name}` }] });
      else if (r.action === 'update') for (const k of ['status', 'qty', 'eta', 'driver']) if (r.payload && k in r.payload) row[k] = r.payload[k];
      return ok(d, maskRow(row, d.maskFields));
    }

    const d = ev({ type: r.type });
    if (d.effect === 'DENY') return deny(d);
    switch (r.type) {
      case 'evidence':
        return ok(d, r.payload?.verify ? { ok: true, checked: this.log.length, issues: [] } : { records: [...this.log].reverse().slice(0, 200), batches: [], blocks: [] });
      case 'policy':
        if (r.action === 'update') {
          this.version++;
          r.payload?.enabled ? this.disabled.delete(String(r.payload.ruleId)) : this.disabled.add(String(r.payload?.ruleId));
        }
        return ok({ ...d, policyVersion: this.version }, { version: this.version, rules: RULES.map((x) => ({ ...x, enabled: !this.disabled.has(x.id) })) });
      case 'user':
        if (r.action === 'update' && r.id) r.payload?.revoked ? this.revoked.add(r.id) : this.revoked.delete(r.id);
        return ok(d, DEMO_USERS.map((u) => ({ ...u, revoked: this.revoked.has(u.id) })));
      case 'monitor':
        return ok(d, { ...this.stats, sessions: this.sessions.size, queueDepth: 0, breaker: 'CLOSED', chainUp: true, p95: 80, note: 'mock data' });
      default:
        return { status: 400, code: 'BAD_REQUEST', error: 'Unsupported' };
    }
  }
}
