import React, { useEffect, useState } from 'react';
import { useResource } from '../../hooks/useResource.js';
import { money, statusLabel } from '../../lib/format.mjs';
import { TransferOrder } from './TransferOrder.jsx';
import { Bill } from '../billing/Bill.jsx';
import { actionLabels, compareOrders, delayedOrder, orderActions, orderAgeMinutes, orderMatches, orderSearchMatches, orderStatuses } from './order-actions.mjs';

function Ticket({ order, role, busy, onStatus, onBill, onTransfer }) {
  const now = Date.now();
  const elapsed = orderAgeMinutes(order, now);
  const label = String(order.orderNumber || order.id).slice(-8).toUpperCase();
  const grouped = new Map();
  for (const item of order.items ?? []) {
    const station = item.kitchenStation || 'Kitchen';
    if (!grouped.has(station)) grouped.set(station, []);
    grouped.get(station).push(item);
  }
  return <article className="panel ticket stack">
    <header className="section-head">
      <div><strong>{order.tableName || 'Table order'}</strong><p className="muted">#{label}{elapsed !== null ? ` · ${elapsed}m ago` : ' · Order time unavailable'}</p></div>
      <div className="actions">
        {delayedOrder(order, now) && <span className="pill pill-warn">Delayed</span>}
        <span className={`pill ${order.status === 'ready' ? 'pill-good' : ''}`}>{statusLabel(order.status)}</span>
      </div>
    </header>
    {[...grouped].map(([station, items]) => <div key={station}>
    <p className="muted station-label">{station}</p>
    <ul className="lined">
      {items.map((item, index) => <li key={index}>
        <div><strong>{item.quantity} × {item.name}</strong>
          {item.variant && <small>{typeof item.variant === 'string' ? item.variant : item.variant.name}</small>}
          {item.modifiers?.length > 0 && <small>{item.modifiers.map((option) => typeof option === 'string' ? option : option.name).join(', ')}</small>}
          {item.note && <small>Note: {item.note}</small>}
        </div>
        {role !== 'kitchen' && <span>{money(item.lineTotalPaise)}</span>}
      </li>)}
    </ul></div>)}
    {role !== 'kitchen' && <div className="section-head"><span className="muted">{statusLabel(order.paymentStatus)}</span><strong>{money(order.totalPaise)}</strong></div>}
    <div className="actions">
      {orderActions(order, role).map((status) => <button
        className={status === 'cancelled' ? 'danger secondary' : undefined}
        key={status} disabled={busy} onClick={() => onStatus(order, status)}
      >{actionLabels[status]}</button>)}
      {role !== 'kitchen' && <button className="secondary" disabled={busy} onClick={() => onBill(order)}>View bill</button>}
      {role === 'admin' && ['placed', 'accepted', 'preparing', 'ready'].includes(order.status) && order.paymentStatus === 'pending' &&
        <button className="secondary" disabled={busy} onClick={() => onTransfer(order)}>Move table</button>}
    </div>
  </article>;
}

export function OrderQueue({ request, role, watch }) {
  const { data, error, loading, refresh } = useResource(request, '/orders', 'orders', 5000);
  const [filter, setFilter] = useState('active');
  const [query, setQuery] = useState('');
  const [station, setStation] = useState('');
  const [busy, setBusy] = useState(null);
  const [note, setNote] = useState('');
  const [mutationError, setMutationError] = useState('');
  const [billOrder, setBillOrder] = useState(null);
  const [transferOrder, setTransferOrder] = useState(null);
  useEffect(() => {
    if (!watch) return undefined;
    const controller = new AbortController();
    let timer;
    async function connect() {
      try {
        await watch(refresh, controller.signal);
      } catch {
        // Polling continues when live updates are unavailable.
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(connect, 8000);
      }
    }
    connect();
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [watch, refresh]);
  const stations = [...new Set((data ?? []).flatMap((order) =>
    (order.items ?? []).map((item) => item.kitchenStation || 'Kitchen')
  ))].sort();
  const activeStation = stations.includes(station) ? station : '';
  const tickets = [...(data ?? [])].filter((order) => orderSearchMatches(order, query) && orderMatches(order, filter) && (!activeStation ||
    (order.items ?? []).some((item) => (item.kitchenStation || 'Kitchen') === activeStation))
  ).sort(compareOrders);
  const newOrders = (data ?? []).filter((order) => order.status === 'placed').length;

  async function statusChange(order, nextStatus) {
    if (busy) return;
    const reason = nextStatus === 'cancelled' ? window.prompt('Why is this order being cancelled?')?.trim() : undefined;
    if (nextStatus === 'cancelled' && !reason) return;
    setBusy(order.id);
    setMutationError('');
    setNote('');
    try {
      await request(`/orders/${encodeURIComponent(order.id)}/status`, {
        method: 'PATCH', body: { status: nextStatus, ...(reason ? { reason } : {}) },
      });
      setNote(`Order updated: ${statusLabel(nextStatus)}.`);
      refresh();
    } catch (err) {
      setMutationError(err.message);
      refresh();
    } finally {
      setBusy(null);
    }
  }

  return <section className="stack">
    <div className="section-head">
      <div><h2>{role === 'kitchen' ? 'Kitchen queue' : 'Order queue'}</h2><p className="muted">Live order updates with automatic refresh as a fallback.</p></div>
      <button className="secondary" onClick={refresh}>Refresh</button>
    </div>
    <div className="section-head">
      <label className="compact">Show<select value={filter} onChange={(e) => setFilter(e.target.value)}>
        <option value="active">Active orders</option><option value="all">All orders</option>
        <option value="delayed">Delayed (20+ minutes)</option>{role !== 'kitchen' && <option value="paid">Paid</option>}
        {orderStatuses.map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}
      </select></label>
      {stations.length > 0 && <label className="compact">Station<select value={activeStation} onChange={(event) => setStation(event.target.value)}>
        <option value="">All stations</option>{stations.map((name) => <option key={name} value={name}>{name}</option>)}
      </select></label>}
      <p role="status" className={newOrders ? 'pill pill-warn' : 'muted'}>
        {newOrders ? `${newOrders} awaiting acceptance` : 'No orders awaiting acceptance'}
      </p>
    </div>
    <label>Search orders<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Table, order, dish, station or option" /></label>
    <p role="status" className="muted">Showing {tickets.length} of {(data ?? []).length} returned orders</p>
    {(query || activeStation || filter !== 'active') && <button type="button" className="secondary" onClick={() => { setQuery(''); setStation(''); setFilter('active'); }}>Reset order queue filters</button>}
    {note && <p role="status" className="notice">{note}</p>}
    {(mutationError || error) && <p role="alert" className="error">{mutationError || error}</p>}
    {loading && <p role="status">Loading orders…</p>}
    {!loading && !error && tickets.length === 0 && <p className="panel muted">No orders in this view.</p>}
    <div className="ticket-grid">{tickets.map((order) => <Ticket key={order.id} order={order} role={role} busy={!!busy} onStatus={statusChange} onBill={setBillOrder} onTransfer={setTransferOrder} />)}</div>
    {transferOrder && <TransferOrder request={request} order={transferOrder} onClose={() => setTransferOrder(null)}
      onSaved={() => { setTransferOrder(null); setNote('Order moved to the new table.'); refresh(); }} />}
    {billOrder && <Bill request={request} order={billOrder} role={role} onClose={() => setBillOrder(null)} onPaid={refresh} />}
  </section>;
}
