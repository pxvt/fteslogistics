import { useState } from 'react';
import { WAREHOUSES } from '../core/directory';
import type { Masked, Order } from '../core/domain';
import { Notice, Page, QueryState, StatusBadge, Table, V, usd } from '../components/ui';
import { useAction, useQuery } from '../hooks';
import { useI18n } from '../i18n';
import { useCan } from '../state';

export function OrdersPage() {
  const { tr } = useI18n();
  const can = useCan();
  const q = useQuery<Masked<Order>[]>({ action: 'list', type: 'order' });
  const act = useAction();
  const [form, setForm] = useState({ items: '', warehouseId: 'WH-HCM', partnerOrg: 'TECHPARTS', valueUSD: 1000 });

  const approve = async (o: Order) => {
    await act.run({ action: 'approve', type: 'order', id: o.id });
    q.reload();
  };
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await act.run({ action: 'create', type: 'order', payload: { ...form, status: 'PENDING_APPROVAL', internalNotes: null } });
    if (r.ok) {
      setForm({ ...form, items: '' });
      q.reload();
    }
  };

  return (
    <Page title={tr('Đơn mua hàng', 'Purchase orders')} sub={tr('Duyệt đơn chịu ràng buộc hạn mức và phân tách nhiệm vụ (ABAC).', 'Approval is bound by limits and separation of duties (ABAC).')}>
      <Notice res={act.last} />
      <QueryState q={q}>
        {(rows) => (
          <Table
            rows={rows}
            cols={[
              { h: 'ID', cell: (r) => <b>{r.id}</b> },
              { h: tr('Nhà cung cấp', 'Supplier'), cell: (r) => r.partnerOrg },
              { h: tr('Kho', 'Site'), cell: (r) => r.warehouseId },
              { h: tr('Hàng hoá', 'Items'), cell: (r) => r.items },
              { h: tr('Giá trị', 'Value'), cls: 'num', cell: (r) => <V row={r} field="valueUSD" fmt={usd} /> },
              { h: tr('Người tạo', 'Created by'), cell: (r) => r.createdBy },
              { h: tr('Trạng thái', 'Status'), cell: (r) => <StatusBadge status={r.status} /> },
              { h: '', cell: (r) => r.status === 'PENDING_APPROVAL' && can('order', 'approve') && <button disabled={act.busy} onClick={() => void approve(r)}>{tr('Duyệt', 'Approve')}</button> },
            ]}
          />
        )}
      </QueryState>

      {can('order', 'create') && (
        <form className="card form inline" onSubmit={(e) => void create(e)}>
          <h3>{tr('Tạo đơn mới', 'New order')}</h3>
          <input required placeholder={tr('Hàng hoá', 'Items')} value={form.items} onChange={(e) => setForm({ ...form, items: e.target.value })} />
          <select value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}>{WAREHOUSES.map((w) => <option key={w.id}>{w.id}</option>)}</select>
          <select value={form.partnerOrg} onChange={(e) => setForm({ ...form, partnerOrg: e.target.value })}>{['TECHPARTS', 'FRESHFARM', 'PACKWELL'].map((o) => <option key={o}>{o}</option>)}</select>
          <input type="number" min={0} value={form.valueUSD} onChange={(e) => setForm({ ...form, valueUSD: +e.target.value })} />
          <button className="primary" disabled={act.busy}>{tr('Tạo', 'Create')}</button>
        </form>
      )}
    </Page>
  );
}
