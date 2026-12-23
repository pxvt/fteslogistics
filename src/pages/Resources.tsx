import { useState } from 'react';
import { WAREHOUSES } from '../core/directory';
import type { InventoryItem, Masked, Supplier, Vehicle } from '../core/domain';
import { Badge, Notice, Page, QueryState, StatusBadge, Table, V, usd } from '../components/ui';
import { useAction, useQuery } from '../hooks';
import { useI18n } from '../i18n';
import { useCan } from '../state';

export function InventoryPage() {
  const { tr } = useI18n();
  const can = useCan();
  const q = useQuery<InventoryItem[]>({ action: 'list', type: 'inventory' });
  const act = useAction();
  const [f, setF] = useState({ name: '', warehouseId: 'WH-HCM', qty: 0, hazmat: false });

  const adjust = async (i: InventoryItem, d: number) => {
    await act.run({ action: 'update', type: 'inventory', id: i.id, payload: { qty: Math.max(0, i.qty + d) } });
    q.reload();
  };
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await act.run({ action: 'create', type: 'inventory', payload: { ...f, reorderPoint: 50, sensitivity: 'internal' } });
    if (r.ok) {
      setF({ ...f, name: '' });
      q.reload();
    }
  };

  return (
    <Page title={tr('Tồn kho', 'Inventory')} sub={tr('Nhân viên kho chỉ thấy kho được phân công.', 'Warehouse staff only see their assigned sites.')}>
      <Notice res={act.last} />
      <QueryState q={q}>
        {(rows) => (
          <Table
            rows={rows}
            cols={[
              { h: 'SKU', cell: (r) => <b>{r.id}</b> },
              { h: tr('Tên', 'Name'), cell: (r) => <>{r.name} {r.hazmat && <Badge tone="red">HAZMAT</Badge>}</> },
              { h: tr('Kho', 'Site'), cell: (r) => r.warehouseId },
              { h: tr('Tồn', 'Qty'), cls: 'num', cell: (r) => <>{r.qty} {r.qty <= r.reorderPoint && <Badge tone="amber">{tr('thấp', 'low')}</Badge>}</> },
              { h: tr('Mức đặt lại', 'Reorder'), cls: 'num', cell: (r) => r.reorderPoint },
              { h: '', cell: (r) => can('inventory', 'update') && <span className="row"><button disabled={act.busy} onClick={() => void adjust(r, -10)}>−10</button><button disabled={act.busy} onClick={() => void adjust(r, 10)}>+10</button></span> },
            ]}
          />
        )}
      </QueryState>
      {can('inventory', 'create') && (
        <form className="card form inline" onSubmit={(e) => void add(e)}>
          <h3>{tr('Thêm SKU', 'Add SKU')}</h3>
          <input required placeholder={tr('Tên', 'Name')} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <select value={f.warehouseId} onChange={(e) => setF({ ...f, warehouseId: e.target.value })}>{WAREHOUSES.map((w) => <option key={w.id}>{w.id}</option>)}</select>
          <input type="number" min={0} value={f.qty} onChange={(e) => setF({ ...f, qty: +e.target.value })} />
          <label className="check"><input type="checkbox" checked={f.hazmat} onChange={(e) => setF({ ...f, hazmat: e.target.checked })} /> HAZMAT</label>
          <button className="primary" disabled={act.busy}>{tr('Thêm', 'Add')}</button>
        </form>
      )}
    </Page>
  );
}

export function FleetPage() {
  const { tr } = useI18n();
  const can = useCan();
  const q = useQuery<Vehicle[]>({ action: 'list', type: 'vehicle' });
  const act = useAction();
  const set = async (v: Vehicle, status: string) => {
    await act.run({ action: 'update', type: 'vehicle', id: v.id, payload: { status } });
    q.reload();
  };
  return (
    <Page title={tr('Đội xe', 'Fleet')}>
      <Notice res={act.last} />
      <QueryState q={q}>
        {(rows) => (
          <Table
            rows={rows}
            cols={[
              { h: 'ID', cell: (r) => <b>{r.id}</b> },
              { h: tr('Loại', 'Type'), cell: (r) => <>{r.type} {r.hazmat && <Badge tone="red">HAZMAT</Badge>}</> },
              { h: tr('Nhà vận chuyển', 'Carrier'), cell: (r) => r.partnerOrg },
              { h: tr('Tài xế', 'Driver'), cell: (r) => r.driver },
              { h: tr('Kho', 'Site'), cell: (r) => r.warehouseId },
              { h: tr('Trạng thái', 'Status'), cell: (r) => can('vehicle', 'update') ? (
                <select value={r.status} onChange={(e) => void set(r, e.target.value)}>{['IDLE', 'EN_ROUTE', 'MAINTENANCE'].map((s) => <option key={s}>{s}</option>)}</select>
              ) : <StatusBadge status={r.status} /> },
            ]}
          />
        )}
      </QueryState>
    </Page>
  );
}

export function SuppliersPage() {
  const { tr } = useI18n();
  const q = useQuery<Masked<Supplier>[]>({ action: 'list', type: 'supplier' });
  return (
    <Page title={tr('Nhà cung cấp', 'Suppliers')} sub={tr('Dữ liệu mật: cần clearance 3 và thiết bị tin cậy.', 'Confidential: needs clearance 3 and a trusted device.')}>
      <QueryState q={q}>
        {(rows) => (
          <Table
            rows={rows}
            cols={[
              { h: 'ID', cell: (r) => <b>{r.id}</b> },
              { h: tr('Tên', 'Name'), cell: (r) => r.name },
              { h: tr('Đánh giá', 'Rating'), cell: (r) => r.rating },
              { h: tr('Giá trị hợp đồng', 'Contract value'), cls: 'num', cell: (r) => <V row={r} field="contractValueUSD" fmt={usd} /> },
              { h: tr('Liên hệ', 'Contact'), cell: (r) => r.contact },
            ]}
          />
        )}
      </QueryState>
    </Page>
  );
}
