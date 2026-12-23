import { useState } from 'react';
import type { Masked, Shipment } from '../core/domain';
import { Badge, Notice, Page, QueryState, StatusBadge, Table, V, usd } from '../components/ui';
import { useAction, useQuery } from '../hooks';
import { useI18n } from '../i18n';
import { useCan } from '../state';

type S = Masked<Shipment>;

export default function ShipmentsPage() {
  const { tr } = useI18n();
  const can = useCan();
  const q = useQuery<S[]>({ action: 'list', type: 'shipment' });
  const act = useAction();
  const [status, setStatus] = useState('');
  const [sel, setSel] = useState<S | null>(null);

  const run = async (action: 'dispatch' | 'update', s: S, payload?: Record<string, unknown>) => {
    const r = await act.run<S>({ action, type: 'shipment', id: s.id, payload });
    if (r.ok && r.data) setSel(r.data);
    q.reload();
  };

  const exportCsv = async () => {
    const r = await act.run<S[]>({ action: 'export', type: 'shipment' });
    if (!r.ok || !r.data) return;
    const head = ['id', 'orderId', 'origin', 'destination', 'status', 'eta', 'valueUSD', 'costUSD'] as const;
    const csv = [head.join(','), ...r.data.map((s) => head.map((h) => s[h] ?? '').join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'shipments.csv';
    a.click();
  };

  return (
    <Page
      title={tr('Vận đơn', 'Shipments')}
      actions={
        <>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{tr('Tất cả trạng thái', 'All statuses')}</option>
            {['PLANNED', 'IN_TRANSIT', 'DELIVERED', 'DELAYED', 'EXCEPTION'].map((s) => <option key={s}>{s}</option>)}
          </select>
          {can('shipment', 'export') && <button onClick={() => void exportCsv()}>{tr('Xuất CSV', 'Export CSV')}</button>}
        </>
      }
    >
      <Notice res={act.last} />
      <div className="split">
        <QueryState q={q}>
          {(rows) => (
            <Table
              rows={rows.filter((r) => !status || r.status === status)}
              active={sel?.id}
              onRow={setSel}
              cols={[
                { h: 'ID', cell: (r) => <b>{r.id}</b> },
                { h: tr('Tuyến', 'Route'), cell: (r) => `${r.origin} → ${r.destination}` },
                { h: tr('Kho', 'Site'), cell: (r) => r.warehouseId },
                { h: tr('Nhà vận chuyển', 'Carrier'), cell: (r) => r.partnerOrg },
                { h: tr('Trạng thái', 'Status'), cell: (r) => <StatusBadge status={r.status} /> },
                { h: 'ETA', cell: (r) => r.eta },
                { h: tr('Nhãn', 'Tags'), cell: (r) => <>{r.hazmat && <Badge tone="red">HAZMAT</Badge>} {r.sensitivity === 'confidential' && <Badge tone="amber">confidential</Badge>}</> },
                { h: tr('Giá trị', 'Value'), cls: 'num', cell: (r) => <V row={r} field="valueUSD" fmt={usd} /> },
                { h: tr('Chi phí', 'Cost'), cls: 'num', cell: (r) => <V row={r} field="costUSD" fmt={usd} /> },
              ]}
            />
          )}
        </QueryState>

        {sel && (
          <aside className="card detail">
            <div className="row between"><h3>{sel.id}</h3><button className="ghost" onClick={() => setSel(null)}>✕</button></div>
            <p>{sel.origin} → {sel.destination} · <StatusBadge status={sel.status} /></p>
            <p className="small muted">{tr('Ghi chú nội bộ', 'Internal notes')}: <V row={sel} field="internalNotes" /></p>
            <ul className="timeline">{sel.events.map((e) => <li key={e.ts + e.text}><span className="muted small">{e.ts}</span> {e.text}</li>)}</ul>
            <div className="row">
              {can('shipment', 'dispatch') && (
                <button className="primary" disabled={act.busy} onClick={() => void run('dispatch', sel)}>{tr('Điều phối', 'Dispatch')}</button>
              )}
              <button disabled={act.busy} onClick={() => void run('update', sel, { status: 'DELIVERED' })}>{tr('Đã giao', 'Mark delivered')}</button>
            </div>
            <p className="muted small">{tr('Nút luôn hiển thị để bạn thấy lý do Host từ chối (ví dụ HAZMAT, ngoài giờ, phạm vi kho).', 'Buttons stay visible so you can see why the Host refuses (e.g. HAZMAT, off-hours, site scope).')}</p>
          </aside>
        )}
      </div>
    </Page>
  );
}
