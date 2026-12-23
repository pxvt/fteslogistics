import type { ReactNode } from 'react';
import type { ApiResponse } from '../api';
import { useI18n } from '../i18n';

export const Badge = ({ tone = 'gray', children }: { tone?: 'gray' | 'green' | 'red' | 'amber' | 'blue'; children: ReactNode }) => (
  <span className={`badge ${tone}`}>{children}</span>
);

const STATUS_TONE: Record<string, 'gray' | 'green' | 'red' | 'amber' | 'blue'> = {
  IN_TRANSIT: 'blue', DELIVERED: 'green', FULFILLED: 'green', APPROVED: 'green', IDLE: 'gray', PLANNED: 'gray', DRAFT: 'gray',
  DELAYED: 'amber', PENDING_APPROVAL: 'amber', EN_ROUTE: 'blue', MAINTENANCE: 'amber', EXCEPTION: 'red',
};
export const StatusBadge = ({ status }: { status: string }) => <Badge tone={STATUS_TONE[status] ?? 'gray'}>{status.replace('_', ' ')}</Badge>;

export const Page = ({ title, sub, actions, children }: { title: string; sub?: string; actions?: ReactNode; children: ReactNode }) => (
  <section className="page">
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <p className="muted">{sub}</p>}
      </div>
      <div className="row">{actions}</div>
    </header>
    {children}
  </section>
);

/** Field value that may have been masked by an ABAC obligation. */
export function V({ row, field, fmt }: { row: { _masked?: string[] }; field: string; fmt?: (v: never) => ReactNode }) {
  const { tr } = useI18n();
  const value = (row as Record<string, unknown>)[field];
  if (row._masked?.includes(field) || value === null || value === undefined)
    return <span className="masked" title={tr('Bị ẩn theo chính sách ABAC', 'Hidden by ABAC policy')}>••••</span>;
  return <>{fmt ? fmt(value as never) : String(value)}</>;
}
export const usd = (v: number) => '$' + v.toLocaleString('en-US');

/** Explains a Host response: ALLOW is silent, DENY lists the policy reasons, other errors show the code. */
export function Denied({ res }: { res: ApiResponse }) {
  const { lang, tr } = useI18n();
  const d = res.decision;
  return (
    <div className="denied" role="alert">
      <strong>{res.status === 403 ? tr('Truy cập bị từ chối', 'Access denied') : tr('Yêu cầu không thành công', 'Request failed')}</strong>
      <span className="code"> {res.status} {res.code}</span>
      {d && d.reasons.length > 0 && (
        <ul>
          {d.reasons.map((r) => (
            <li key={r.code}>
              {r.text[lang]} <code>{r.code}</code>
            </li>
          ))}
        </ul>
      )}
      {!d && res.error && <p>{res.error}</p>}
      {(res.code === 'FAIL_CLOSED' || res.code === 'CIRCUIT_OPEN' || res.code === 'RATE_LIMITED' || res.code === 'LOAD_SHED') && (
        <p className="muted">{tr('Host đang bảo vệ hệ thống (fail-closed / ngắt mạch / giới hạn tốc độ). Thử lại sau.', 'The Host is protecting the system (fail-closed / circuit breaker / rate limit). Retry later.')}</p>
      )}
      <p className="muted small">
        {d && <>policy_version {d.policyVersion} · </>}
        {res.evidenceId && <>evidence {res.evidenceId.slice(0, 8)} · </>}
        {res.latencyMs} ms
      </p>
    </div>
  );
}

export function Notice({ res, okText }: { res: ApiResponse | null; okText?: string }) {
  const { tr } = useI18n();
  if (!res) return null;
  if (!res.ok) return <Denied res={res} />;
  return (
    <div className="okbox">
      ✓ {okText ?? tr('Đã được Host cho phép', 'Allowed by the Host')}
      <span className="muted small">
        {' '}
        · policy_version {res.decision?.policyVersion} {res.evidenceId && `· evidence ${res.evidenceId.slice(0, 8)}`}
      </span>
    </div>
  );
}

/** Renders loading / denied / error, then the data. */
export function QueryState<T>({ q, children }: { q: { loading: boolean; res?: ApiResponse<T>; data?: T }; children: (data: T, res: ApiResponse<T>) => ReactNode }) {
  const { tr } = useI18n();
  if (!q.res) return <p className="muted">{tr('Đang tải…', 'Loading…')}</p>;
  if (!q.res.ok) return <Denied res={q.res} />;
  return (
    <div className={q.loading ? 'dim' : undefined}>
      {q.res.hidden ? (
        <p className="muted small">
          🔒 {tr(`${q.res.hidden} bản ghi bị ẩn bởi ABAC (ngoài phạm vi của bạn).`, `${q.res.hidden} record(s) hidden by ABAC (outside your scope).`)}
        </p>
      ) : null}
      {children(q.data as T, q.res)}
    </div>
  );
}

export interface Col<T> {
  h: string;
  cell: (row: T) => ReactNode;
  cls?: string;
}
export function Table<T extends { id: string }>({ rows, cols, onRow, active }: { rows: T[]; cols: Col<T>[]; onRow?: (r: T) => void; active?: string }) {
  const { tr } = useI18n();
  if (!rows.length) return <p className="muted">{tr('Không có dữ liệu.', 'No data.')}</p>;
  return (
    <div className="tablewrap">
      <table>
        <thead>
          <tr>{cols.map((c) => <th key={c.h}>{c.h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={r.id === active ? 'active' : onRow ? 'click' : undefined} onClick={() => onRow?.(r)}>
              {cols.map((c) => <td key={c.h} className={c.cls}>{c.cell(r)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
