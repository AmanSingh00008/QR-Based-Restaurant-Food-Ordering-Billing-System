import React, { useEffect, useState } from 'react';
import { customerApi } from '../../services/customer-api.mjs';
import { label } from '../../lib/format.mjs';
import Receipt, { OrderLines, OrderTotals } from '../billing/Receipt.jsx';

const stages = ['placed', 'accepted', 'preparing', 'ready', 'served'];
const aliases = { pending: 'placed', submitted: 'placed', confirmed: 'accepted', completed: 'served', paid: 'served', cooking: 'preparing' };
const normalize = (status) => String(status ?? '').toLowerCase().replace(/[^a-z]+/g, '_');

export default function OrderTracker({ token, orderId, initialOrder, onDismiss }) {
  const [order, setOrder] = useState(initialOrder);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [bill, setBill] = useState(null);
  const [billError, setBillError] = useState('');
  const [billLoading, setBillLoading] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    const refresh = async () => {
      try {
        const data = await customerApi.order(token, orderId, controller.signal);
        if (!controller.signal.aborted) {
          setOrder(data.order);
          setLastUpdated(new Date());
          setError('');
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message || 'Could not refresh your order.');
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(refresh, 5000);
      }
    };
    refresh();
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [token, orderId]);

  async function getBill() {
    setBillLoading(true);
    setBillError('');
    try {
      const data = await customerApi.bill(token, orderId);
      setBill(data.bill);
    } catch (err) {
      setBillError(err.message || 'Could not load the bill.');
    } finally {
      setBillLoading(false);
    }
  }

  const raw = normalize(order?.status);
  const current = stages.indexOf(aliases[raw] || raw);

  return (
    <section className="panel tracker" aria-labelledby="tracker-title">
      <div className="row"><h2 id="tracker-title">Order status</h2>
        <button type="button" className="quiet" onClick={onDismiss}>Back to menu</button>
      </div>
      {error && <p className="notice error" role="alert">{error} Retrying automatically.</p>}
      {!order && !error && <p role="status">Loading order…</p>}
      {order && <>
        <p className="order-code">Order <code>{order.id ?? orderId}</code></p>
        {lastUpdated && <p className="fine-print">Last checked at <time dateTime={lastUpdated.toISOString()}>
          {lastUpdated.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' })}
        </time></p>}
        <p className="pill" role="status">{label(order.status) || 'Received'}</p>
        {order.cancellationReason && <p className="notice error">{order.cancellationReason}</p>}
        {current >= 0 && (
          <ol className="progress-list" aria-label="Kitchen progress">
            {stages.map((stage, index) => <li key={stage} aria-current={index === current ? 'step' : undefined} data-done={index <= current}>{label(stage)}</li>)}
          </ol>
        )}
        <OrderLines items={order.items} />
        <OrderTotals order={order} />
        {order.paymentStatus && <p>Payment: {label(order.paymentStatus)}</p>}
        <button className="quiet" type="button" onClick={getBill} disabled={billLoading}>{billLoading ? 'Loading bill…' : bill ? 'Refresh bill' : 'View bill'}</button>
        {billError && <p className="notice error" role="alert">{billError}</p>}
        {bill && <Receipt bill={bill} />}
      </>}
    </section>
  );
}
