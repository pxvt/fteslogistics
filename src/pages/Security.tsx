import { useState } from 'react';
import { Badge, Notice, Page, QueryState, Table } from '../components/ui';
import type { Subject } from '../core/types';
import { useAction, useQuery } from '../hooks';
import { useI18n } from '../i18n';
import { useCan } from '../state';

interface EvRec {
  id: string;
  evidence_id: string;
  timestamp: string;
  host_id: string;
  subject: string;
  resource: string;
  action: string;
  decision: 'ALLOW' | 'DENY';
  policy_version: number;
  prev_hash: string;
  hash: string;
  status?: string;
  block?: number;
}
interface EvData {
  records: Omit<EvRec, 'id'>[];
  batches: unknown[];
  blocks: unknown[];
}
interface Verify {
  ok: boolean;
  checked: number;
  issues: { index: number; issue: string }[];
}

/** Read-only viewer of the Host's evidence ledger (hash chain + on-chain anchors). */
export function EvidencePage() {
  const { tr } = useI18n();
  const q = useQuery<EvData>({ action: 'list', type: 'evidence' });
  const act = useAction();
  const [v, setV] = useState<Verify | null>(null);

  const verify = async () => {
    const r = await act.run<Verify>({ action: 'read', type: 'evidence', payload: { verify: true } });
    setV(r.ok ? (r.data ?? null) : null);
  };

  return (
    <Page
      title={tr('Bằng chứng truy cập', 'Access evidence')}
      sub={tr('Mỗi quyết định ALLOW/DENY được Host ghi thành hash-chain và neo lên blockchain.', 'Every ALLOW/DENY decision is hash-chained by the Host and anchored on-chain.')}
      actions={
        <>
          <button onClick={q.reload}>{tr('Tải lại', 'Reload')}</button>
          <button className="primary" disabled={act.busy} onClick={() => void verify()}>{tr('Đối chiếu toàn vẹn', 'Verify integrity')}</button>
        </>
      }
    >
      {!act.last?.ok && <Notice res={act.last} />}
      {v && (
        <div className={v.ok ? 'okbox' : 'denied'}>
          {v.ok ? `✓ ${tr('Toàn vẹn', 'Intact')}: ${v.checked} ${tr('bản ghi khớp hash/Merkle root', 'records match hashes/Merkle roots')}` : (
            <>
              ✗ {tr('Phát hiện sai lệch', 'Mismatch detected')}
              <ul>{v.issues.map((i) => <li key={i.index + i.issue}>#{i.index}: {i.issue}</li>)}</ul>
            </>
          )}
        </div>
      )}
      <QueryState q={q}>
        {(d) => (
          <Table
            rows={d.records.map((r) => ({ ...r, id: r.evidence_id }))}
            cols={[
              { h: 'Time', cell: (r) => r.timestamp.slice(11, 19) },
              { h: 'Host', cell: (r) => r.host_id },
              { h: 'Subject', cell: (r) => <code>{r.subject}</code> },
              { h: 'Resource', cell: (r) => r.resource },
              { h: 'Action', cell: (r) => r.action },
              { h: 'Decision', cell: (r) => <Badge tone={r.decision === 'ALLOW' ? 'green' : 'red'}>{r.decision}</Badge> },
              { h: 'policy', cell: (r) => 'v' + r.policy_version },
              { h: 'hash', cell: (r) => <code title={r.hash}>{r.hash.slice(0, 10)}…</code> },
              { h: 'anchor', cell: (r) => (r.status === 'anchored' ? `#${r.block}` : r.status ?? '—') },
            ]}
          />
        )}
      </QueryState>
    </Page>
  );
}

type UserRow = Subject & { revoked: boolean };
export function UsersPage() {
  const { tr } = useI18n();
  const can = useCan();
  const q = useQuery<UserRow[]>({ action: 'list', type: 'user' });
  const act = useAction();
  const toggle = async (u: UserRow) => {
    await act.run({ action: 'update', type: 'user', id: u.id, payload: { revoked: !u.revoked } });
    q.reload();
  };
  return (
    <Page title={tr('Người dùng & danh tính', 'Users & identities')} sub={tr('Thu hồi danh tính ghi vào RevocationList trên chain; thay đổi cần MFA.', 'Revocation is written to the on-chain RevocationList; changes need MFA.')}>
      <Notice res={act.last} />
      <QueryState q={q}>
        {(rows) => (
          <Table
            rows={rows}
            cols={[
              { h: 'ID', cell: (r) => <b>{r.id}</b> },
              { h: tr('Tên', 'Name'), cell: (r) => r.name },
              { h: 'Role', cell: (r) => <Badge tone="blue">{r.role}</Badge> },
              { h: 'Org', cell: (r) => r.org },
              { h: 'Scope', cell: (r) => (r.scope === 'site' ? r.warehouseIds.join(',') : r.scope) },
              { h: 'Clr', cell: (r) => r.clearance },
              { h: 'Certs', cell: (r) => r.certifications.join(',') || '—' },
              { h: tr('Trạng thái', 'State'), cell: (r) => <Badge tone={r.revoked ? 'red' : 'green'}>{r.revoked ? 'REVOKED' : 'ACTIVE'}</Badge> },
              { h: '', cell: (r) => can('user', 'update') && <button disabled={act.busy} onClick={() => void toggle(r)}>{r.revoked ? tr('Khôi phục', 'Restore') : tr('Thu hồi', 'Revoke')}</button> },
            ]}
          />
        )}
      </QueryState>
    </Page>
  );
}

/** Generic key/value view of whatever metrics the Host exposes (observability is read-only). */
export function MonitorPage() {
  const { tr } = useI18n();
  const q = useQuery<Record<string, unknown>>({ action: 'read', type: 'monitor' });
  return (
    <Page title={tr('Giám sát Host', 'Host monitor')} sub={tr('Số liệu thụ động từ Host; front-end chỉ đọc, không gọi thẳng Back-end.', 'Passive Host metrics; the front-end is read-only and never calls the Back-end directly.')} actions={<button onClick={q.reload}>{tr('Tải lại', 'Reload')}</button>}>
      <QueryState q={q}>
        {(d) => (
          <div className="kpis">
            {Object.entries(d).filter(([, v]) => typeof v !== 'object').map(([k, v]) => (
              <div className="kpi" key={k}><span className="muted small">{k}</span><b>{String(v)}</b></div>
            ))}
          </div>
        )}
      </QueryState>
    </Page>
  );
}
