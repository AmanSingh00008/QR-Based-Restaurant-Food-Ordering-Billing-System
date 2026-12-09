import React, { useCallback, useState } from 'react';
import { Login } from './features/auth/Login.jsx';
import { readStaffSession, writeStaffSession } from './features/auth/session.mjs';
import { OrderQueue } from './features/orders/OrderQueue.jsx';
import { MenuManager } from './features/menu-management/MenuManager.jsx';
import { TableManager } from './features/table-management/TableManager.jsx';
import { StaffManager } from './features/staff-management/StaffManager.jsx';
import { AssistanceQueue } from './features/assistance/AssistanceQueue.jsx';
import { RestaurantSettings } from './features/settings/RestaurantSettings.jsx';
import { Reports } from './features/reports/Reports.jsx';
import { staffApi, watchOrders } from './lib/api.mjs';
import { statusLabel } from './lib/format.mjs';

const navigation = [
  { id: 'orders', title: 'Orders', roles: ['admin', 'cashier', 'kitchen'] },
  { id: 'menu', title: 'Menu', roles: ['admin'] },
  { id: 'tables', title: 'Tables & QR', roles: ['admin'] },
  { id: 'staff', title: 'Staff', roles: ['admin'] },
  { id: 'assistance', title: 'Requests', roles: ['admin', 'cashier'] },
  { id: 'settings', title: 'Settings', roles: ['admin'] },
  { id: 'reports', title: 'Reports', roles: ['admin', 'cashier'] },
];

export function App() {
  const [session, setSession] = useState(readStaffSession);
  const [page, setPage] = useState('orders');
  const [expired, setExpired] = useState(false);

  function onLogin(value) {
    writeStaffSession(value);
    setSession(value);
    setExpired(false);
    setPage('orders');
  }

  function signOut() {
    const token = session.token;
    writeStaffSession(null);
    setSession(null);
    setExpired(false);
    staffApi('/logout', { method: 'POST', token }).catch(() => {});
  }

  const request = useCallback(async (path, options) => {
    try {
      return await staffApi(path, { ...options, token: session?.token });
    } catch (err) {
      if (err.status === 401) {
        setSession((current) => {
          if (current?.token !== session?.token) return current;
          writeStaffSession(null);
          return null;
        });
        setExpired(true);
      }
      throw err;
    }
  }, [session?.token]);
  const watch = useCallback((onUpdate, signal) =>
    watchOrders(session?.token, onUpdate, signal), [session?.token]);

  if (!session) return <>
    <Login onLogin={onLogin} />
    {expired && <p className="notice session-notice" role="status">Session expired. Please sign in again.</p>}
  </>;
  const role = session.user.role;
  const pages = navigation.filter((item) => item.roles.includes(role));
  const active = pages.find((item) => item.id === page)?.id || 'orders';

  return <div className="app">
    <header className="topbar">
      <div className="shell section-head">
        <div><span className="eyebrow">Restaurant operations</span><h1>Staff workspace</h1></div>
        <div className="identity"><div><strong>{session.user.name || 'Staff'}</strong><span>{statusLabel(role)}</span></div>
          <button className="secondary" onClick={signOut}>Sign out</button></div>
      </div>
    </header>
    <nav className="navigation" aria-label="Workspace sections">
      <div className="shell actions">{pages.map((item) => <button className="nav-link" key={item.id}
        aria-current={active === item.id ? 'page' : undefined} onClick={() => setPage(item.id)}>{item.title}</button>)}</div>
    </nav>
    <main className="shell content">
      {active === 'orders' && <OrderQueue request={request} role={role} watch={watch} />}
      {active === 'menu' && <MenuManager request={request} />}
      {active === 'tables' && <TableManager request={request} />}
      {active === 'staff' && <StaffManager request={request} />}
      {active === 'assistance' && <AssistanceQueue request={request} />}
      {active === 'settings' && <RestaurantSettings request={request} />}
      {active === 'reports' && <Reports request={request} />}
    </main>
  </div>;
}
