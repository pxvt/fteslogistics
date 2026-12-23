import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { Denied } from './components/ui';
import type { Action, ResourceType } from './core/types';
import { I18nProvider } from './i18n';
import Dashboard from './pages/Dashboard';
import { EvidencePage, MonitorPage, UsersPage } from './pages/Security';
import { FleetPage, InventoryPage, SuppliersPage } from './pages/Resources';
import Login from './pages/Login';
import { OrdersPage } from './pages/Orders';
import { PlaygroundPage, PolicyPage } from './pages/Policy';
import ShipmentsPage from './pages/Shipments';
import { AuthProvider, PostureProvider, useAuth, useCan } from './state';

/** Route guard = UX hint. A deep link still hits the Host, which returns the authoritative decision. */
function Guard({ need, children }: { need: [ResourceType, Action]; children: JSX.Element }) {
  const can = useCan();
  if (can(...need)) return children;
  return <div style={{ padding: 24 }}><Denied res={{ ok: false, status: 403, code: 'RBAC_NO_PERMISSION', latencyMs: 0 }} /></div>;
}

function Routed() {
  const { user } = useAuth();
  if (!user) return <Login />;
  const g = (need: [ResourceType, Action], el: JSX.Element) => <Guard need={need}>{el}</Guard>;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="shipments" element={g(['shipment', 'list'], <ShipmentsPage />)} />
        <Route path="orders" element={g(['order', 'list'], <OrdersPage />)} />
        <Route path="inventory" element={g(['inventory', 'list'], <InventoryPage />)} />
        <Route path="fleet" element={g(['vehicle', 'list'], <FleetPage />)} />
        <Route path="suppliers" element={g(['supplier', 'list'], <SuppliersPage />)} />
        <Route path="evidence" element={g(['evidence', 'list'], <EvidencePage />)} />
        <Route path="policy" element={g(['policy', 'list'], <PolicyPage />)} />
        <Route path="playground" element={g(['policy', 'read'], <PlaygroundPage />)} />
        <Route path="users" element={g(['user', 'list'], <UsersPage />)} />
        <Route path="monitor" element={g(['monitor', 'read'], <MonitorPage />)} />
        <Route path="*" element={<Navigate to="/" />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <PostureProvider>
        <AuthProvider>
          <HashRouter>
            <Routed />
          </HashRouter>
        </AuthProvider>
      </PostureProvider>
    </I18nProvider>
  );
}
