import { NavLink, Outlet } from 'react-router-dom';
import { api, computeRisk, type PostureReport } from '../api';
import type { Action, ResourceType } from '../core/types';
import { useI18n } from '../i18n';
import { useAuth, useCan, usePosture } from '../state';
import { useNow } from '../hooks';
import { Badge } from './ui';

interface NavItem {
  to: string;
  vi: string;
  en: string;
  need: [ResourceType, Action];
}
const GROUPS: { vi: string; en: string; items: NavItem[] }[] = [
  {
    vi: 'Vận hành', en: 'Operations',
    items: [
      { to: '/', vi: 'Tổng quan', en: 'Dashboard', need: ['session', 'create'] },
      { to: '/shipments', vi: 'Vận đơn', en: 'Shipments', need: ['shipment', 'list'] },
      { to: '/orders', vi: 'Đơn mua hàng', en: 'Orders', need: ['order', 'list'] },
      { to: '/inventory', vi: 'Tồn kho', en: 'Inventory', need: ['inventory', 'list'] },
      { to: '/fleet', vi: 'Đội xe', en: 'Fleet', need: ['vehicle', 'list'] },
      { to: '/suppliers', vi: 'Nhà cung cấp', en: 'Suppliers', need: ['supplier', 'list'] },
    ],
  },
  {
    vi: 'Bảo mật', en: 'Security',
    items: [
      { to: '/evidence', vi: 'Bằng chứng', en: 'Evidence', need: ['evidence', 'list'] },
      { to: '/policy', vi: 'Chính sách', en: 'Policies', need: ['policy', 'list'] },
      { to: '/playground', vi: 'Mô phỏng quyền', en: 'Access playground', need: ['policy', 'read'] },
      { to: '/users', vi: 'Người dùng', en: 'Users', need: ['user', 'list'] },
      { to: '/monitor', vi: 'Giám sát', en: 'Monitor', need: ['monitor', 'read'] },
    ],
  },
];

function PosturePanel() {
  const { tr } = useI18n();
  const { posture, setPosture } = usePosture();
  const risk = computeRisk(posture);
  const flag = (k: 'managedDevice' | 'diskEncrypted' | 'osPatched' | 'mfa', vi: string, en: string) => (
    <label className="check">
      <input type="checkbox" checked={posture[k]} onChange={(e) => setPosture({ [k]: e.target.checked } as Partial<PostureReport>)} /> {tr(vi, en)}
    </label>
  );
  return (
    <details className="posture">
      <summary>
        {tr('Device posture', 'Device posture')} <Badge tone={risk >= 80 ? 'red' : risk >= 40 ? 'amber' : 'green'}>{tr('rủi ro', 'risk')} {risk}</Badge>
      </summary>
      <p className="muted small">{tr('Gửi kèm mọi request; Host tự tính lại điểm rủi ro.', 'Sent with every request; the Host recomputes the risk score.')}</p>
      {flag('managedDevice', 'Thiết bị được quản lý', 'Managed device')}
      {flag('diskEncrypted', 'Mã hoá ổ đĩa', 'Disk encrypted')}
      {flag('osPatched', 'HĐH đã vá', 'OS patched')}
      {flag('mfa', 'Đã xác thực MFA', 'MFA verified')}
      <label>
        {tr('Mạng', 'Network')}
        <select value={posture.network} onChange={(e) => setPosture({ network: e.target.value as PostureReport['network'] })}>
          <option value="corp">corp</option>
          <option value="vpn">vpn</option>
          <option value="public">public</option>
        </select>
      </label>
      <label>
        {tr('Giờ giả lập', 'Simulated hour')}: {posture.hourOverride ?? tr('thật', 'real')}
        <input type="range" min={-1} max={23} value={posture.hourOverride ?? -1} onChange={(e) => setPosture({ hourOverride: +e.target.value < 0 ? null : +e.target.value })} />
      </label>
    </details>
  );
}

export default function Layout() {
  const { tr, lang, setLang } = useI18n();
  const { user, expiresAt, logout, renew, riskScore } = useAuth();
  const can = useCan();
  const now = useNow();
  const left = Math.max(0, Math.round((expiresAt - now) / 1000));

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <b>FTES</b> Logistics
          <small>Zero Trust · {api.mode === 'mock' ? 'mock API' : 'Host API'}</small>
        </div>
        <nav>
          {GROUPS.map((g) => {
            const items = g.items.filter((i) => can(...i.need));
            return (
              items.length > 0 && (
                <div key={g.en}>
                  <h4>{tr(g.vi, g.en)}</h4>
                  {items.map((i) => (
                    <NavLink key={i.to} to={i.to} end={i.to === '/'}>
                      {tr(i.vi, i.en)}
                    </NavLink>
                  ))}
                </div>
              )
            );
          })}
        </nav>
        <PosturePanel />
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="row">
            <strong>{user?.name}</strong>
            <Badge tone="blue">{user?.role}</Badge>
            <span className="muted small">{user?.org} · clearance {user?.clearance} · {tr('rủi ro', 'risk')} {riskScore}</span>
          </div>
          <div className="row">
            <span className={`ttl ${left < 60 ? 'warn' : ''}`} title="short-lived, device-bound token">
              ⏱ {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
            </span>
            {left < 120 && <button onClick={() => void renew()}>{tr('Gia hạn phiên', 'Renew')}</button>}
            <button className="ghost" onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}>{lang === 'vi' ? 'EN' : 'VI'}</button>
            <button onClick={() => logout()}>{tr('Đăng xuất', 'Sign out')}</button>
          </div>
        </header>
        <main>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
