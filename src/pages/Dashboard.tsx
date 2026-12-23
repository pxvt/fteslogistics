import type { InventoryItem, Masked, Order, Shipment } from '../core/domain';
import { permissionsOf } from '../core/rbac';
import { Badge, Page } from '../components/ui';
import { useQuery } from '../hooks';
import { useI18n } from '../i18n';
import { useAuth } from '../state';

function Kpi({ label, value, tone }: { label: string; value: number | null; tone?: string }) {
  const { tr } = useI18n();
  return (
    <div className={`kpi ${tone ?? ''}`}>
      <span className="muted small">{label}</span>
      <b>{value ?? '—'}</b>
      {value === null && <span className="small muted">{tr('không có quyền', 'no access')}</span>}
    </div>
  );
}

export default function Dashboard() {
  const { tr } = useI18n();
  const { user } = useAuth();
  const sh = useQuery<Masked<Shipment>[]>({ action: 'list', type: 'shipment' });
  const od = useQuery<Masked<Order>[]>({ action: 'list', type: 'order' });
  const inv = useQuery<InventoryItem[]>({ action: 'list', type: 'inventory' });
  const S = sh.data, O = od.data, I = inv.data;
  const byStatus = (S ?? []).reduce<Record<string, number>>((a, s) => ((a[s.status] = (a[s.status] ?? 0) + 1), a), {});
  const max = Math.max(1, ...Object.values(byStatus));

  return (
    <Page title={tr(`Xin chào, ${user!.name}`, `Welcome, ${user!.name}`)} sub={tr('Dữ liệu hiển thị chỉ gồm những gì chính sách cho phép bạn thấy.', 'You only see what policy allows you to see.')}>
      <div className="kpis">
        <Kpi label={tr('Vận đơn đang chạy', 'Shipments in transit')} value={S ? S.filter((s) => s.status === 'IN_TRANSIT').length : null} tone="blue" />
        <Kpi label={tr('Chậm / ngoại lệ', 'Delayed / exception')} value={S ? S.filter((s) => s.status === 'DELAYED' || s.status === 'EXCEPTION').length : null} tone="red" />
        <Kpi label={tr('Đơn chờ duyệt', 'Pending approvals')} value={O ? O.filter((o) => o.status === 'PENDING_APPROVAL').length : null} tone="amber" />
        <Kpi label={tr('SKU dưới mức đặt lại', 'SKUs below reorder point')} value={I ? I.filter((i) => i.qty <= i.reorderPoint).length : null} tone="amber" />
      </div>

      <div className="two">
        <section className="card">
          <h3>{tr('Vận đơn theo trạng thái', 'Shipments by status')}</h3>
          {S ? Object.entries(byStatus).map(([k, v]) => (
            <div key={k} className="bar"><span>{k}</span><i style={{ width: `${(v / max) * 100}%` }} /><b>{v}</b></div>
          )) : <p className="muted">{tr('Không có quyền xem vận đơn.', 'No access to shipments.')}</p>}
          {sh.res?.hidden ? <p className="muted small">🔒 {sh.res.hidden} {tr('vận đơn bị ẩn bởi ABAC', 'shipments hidden by ABAC')}</p> : null}
        </section>

        <section className="card">
          <h3>{tr('Hồ sơ truy cập của bạn', 'Your access profile')}</h3>
          <p className="small"><b>RBAC</b>: <Badge tone="blue">{user!.role}</Badge></p>
          <p className="chips">{permissionsOf(user!.role).map((p) => <code key={p}>{p}</code>)}</p>
          <p className="small"><b>ABAC</b>: scope <code>{user!.scope}</code> · org <code>{user!.org}</code> · clearance <code>{user!.clearance}</code>
            {user!.warehouseIds.length > 0 && <> · sites <code>{user!.warehouseIds.join(',')}</code></>}
            {user!.certifications.length > 0 && <> · certs <code>{user!.certifications.join(',')}</code></>}
            {user!.approvalLimitUSD > 0 && <> · approval ≤ <code>${user!.approvalLimitUSD.toLocaleString()}</code></>}
            {' '}· on-call <code>{String(user!.onCall)}</code></p>
        </section>
      </div>
    </Page>
  );
}
