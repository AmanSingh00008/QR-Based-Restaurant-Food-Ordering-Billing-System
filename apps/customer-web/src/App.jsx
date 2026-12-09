import React, { useEffect, useRef, useState } from 'react';
import Menu from './features/menu/Menu.jsx';
import Cart from './features/cart/Cart.jsx';
import TableAssistance from './features/assistance/TableAssistance.jsx';
import OrderTracker from './features/order-tracking/OrderTracker.jsx';
import { addLine, changeQuantity, orderItems } from './features/cart/cart.mjs';
import { customerApi, ApiError } from './services/customer-api.mjs';
import { orderLocation, readOrderLocation } from './features/order-tracking/order-location.mjs';

import { readPendingOrder, savePendingOrder, readLastOrder, saveLastOrder } from './features/cart/pending-order.mjs';

const getLocation = () => readOrderLocation(window.location.search, window.location.pathname);
const storage = {
  getItem: (key) => window.sessionStorage.getItem(key),
  setItem: (key, value) => window.sessionStorage.setItem(key, value),
  removeItem: (key) => window.sessionStorage.removeItem(key),
};

function newRequestId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  if (!globalThis.crypto?.getRandomValues) throw new Error('Use a current browser to send an order.');
  return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0')).join('');
}

export default function App() {
  const [{ tableToken, orderId }, setLocation] = useState(getLocation);
  const [initialOrder, setInitialOrder] = useState(null);
  const [menu, setMenu] = useState(null);
  const [table, setTable] = useState(null);
  const [settings, setSettings] = useState(null);
  const [menuError, setMenuError] = useState('');
  const [retry, setRetry] = useState(0);
  const [cart, setCart] = useState([]);
  const [orderError, setOrderError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [lastOrder, setLastOrder] = useState(null);
  const checkout = useRef({ pending: false, key: '', payload: '' });

  useEffect(() => {
    const onPopState = () => setLocation(getLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    customerApi.settings(controller.signal).then((data) => {
      if (!controller.signal.aborted) setSettings(data.settings ?? null);
    }).catch(() => {
      // Restaurant branding is optional; ordering must work without it.
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!tableToken) return;
    const controller = new AbortController();
    setMenu(null);
    setTable(null);
    setMenuError('');
    customerApi.menu(tableToken, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setTable(data.table);
          setMenu(data.items);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) setMenuError(err.message || 'Could not load the menu.');
      });
    return () => controller.abort();
  }, [tableToken, retry]);

  useEffect(() => {
    const pending = readPendingOrder(storage, tableToken);
    setCart(pending?.cart ?? []);
    setInitialOrder(null);
    setLastOrder(readLastOrder(storage, tableToken));
    setSubmitting(false);
    setUncertain(Boolean(pending));
    setOrderError(pending ? 'An earlier order was not confirmed. Retry to check the same order.' : '');
    checkout.current = { pending: false, key: pending?.key ?? '', payload: pending?.payload ?? '' };
  }, [tableToken]);

  function showOrder(id) {
    window.history.pushState(null, '', orderLocation(window.location.href, id));
    setLocation(getLocation());
  }

  async function placeOrder() {
    if (checkout.current.pending || !cart.length) return;
    const items = orderItems(cart);
    const payload = JSON.stringify(items);
    const attempt = checkout.current;
    attempt.pending = true;
    setSubmitting(true);
    setOrderError('');

    try {
      if (payload !== attempt.payload || !attempt.key) {
        attempt.key = newRequestId();
        attempt.payload = payload;
      }
      savePendingOrder(storage, tableToken, { cart, key: attempt.key, payload });
      const { order } = await customerApi.placeOrder(tableToken, items, attempt.key);
      if (!order?.id) throw new Error('The restaurant did not return an order number. Please retry.');
      if (checkout.current !== attempt) return;
      saveLastOrder(storage, tableToken, order.id);
      savePendingOrder(storage, tableToken, null);
      setLastOrder(order.id);
      setUncertain(false);
      setInitialOrder(order);
      setCart([]);
      attempt.key = '';
      attempt.payload = '';
      showOrder(order.id);
    } catch (err) {
      if (checkout.current === attempt) {
        const knownFailure = err instanceof ApiError && [400, 401, 403, 404, 409, 410, 422].includes(err.status);
        const recover = Boolean(attempt.key) && !knownFailure;
        setUncertain(recover);
        if (!recover) savePendingOrder(storage, tableToken, null);
        setOrderError(!recover || err instanceof ApiError
          ? err.message
          : 'Could not confirm the order. Retry to check the same order without creating a duplicate.');
      }
    } finally {
      attempt.pending = false;
      if (checkout.current === attempt) setSubmitting(false);
    }
  }

  return (
    <main className="ordering">
      <header className="masthead">
        <div className="brand">
          {settings?.logoUrl ? <img className="brand-logo" alt="" src={settings.logoUrl} referrerPolicy="no-referrer" /> :
            <span className="brand-mark" aria-hidden="true">◈</span>}
          <span>{settings?.name || 'TABLE SERVICE'}</span>
        </div>
        <h1>Order at your table.</h1>
        <p>Browse the menu, send your order to the kitchen, and keep an eye on your bill.</p>
        {(settings?.address || typeof settings?.openingHours === 'string') &&
          <p className="restaurant-meta">{[settings.address, settings.openingHours].filter(Boolean).join(' · ')}</p>}
        {table && <div className="table-actions">
          <span className="table-badge">{table.name}</span>
          <TableAssistance key={tableToken} token={tableToken} />
        </div>}
      </header>
      {!tableToken ? <section className="panel">
        <h2>Scan your table’s QR code</h2>
        <p>Open your phone camera and scan the code at your table. Ask a staff member for help if the code is missing.</p>
      </section> : orderId ? (
        <OrderTracker key={`${tableToken}/${orderId}`} token={tableToken} orderId={orderId}
          initialOrder={initialOrder?.id === orderId ? initialOrder : null} onDismiss={() => showOrder('')} />
      ) : menuError ? (
        <section className="panel">
          <p className="notice error" role="alert">{menuError}</p>
          <button type="button" className="quiet" onClick={() => setRetry((current) => current + 1)}>Try again</button>
        </section>
      ) : !menu ? <p role="status" className="panel">Loading the menu…</p> : (
        <div className="ordering-grid">
          <div>
            {lastOrder && <p><button type="button" className="quiet" onClick={() => showOrder(lastOrder)}>Track last order</button></p>}
            <a className="cart-jump" href="#cart-title">View cart ({cart.reduce((total, line) => total + line.quantity, 0)})</a>
            <Menu items={menu} locked={submitting || uncertain} onAdd={(item, options) => {
              if (!checkout.current.pending && !uncertain) setCart((current) => addLine(current, item, options));
            }} />
          </div>
          <Cart cart={cart} changeQuantity={(key, delta) => {
            if (!checkout.current.pending && !uncertain) setCart((current) => changeQuantity(current, key, delta));
          }} onSubmit={placeOrder} submitting={submitting} uncertain={uncertain} error={orderError} />
        </div>
      )}
    </main>
  );
}
