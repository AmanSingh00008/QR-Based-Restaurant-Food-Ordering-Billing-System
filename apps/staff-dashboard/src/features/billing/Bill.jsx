import React, { useEffect, useRef, useState } from 'react';
import { money, statusLabel } from '../../lib/format.mjs';
import { operationKey, positiveAmount, splitItemGroups } from './payment-helpers.mjs';

function SplitQuote({ request, path, items }) {
  const [mode, setMode] = useState('equal');
  const [chosen, setChosen] = useState(() => new Set());
  const [split, setSplit] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function quote(event) {
    event.preventDefault();
    setError('');
    setSplit(null);
    setBusy(true);
    try {
      const form = new FormData(event.currentTarget);
      const result = mode === 'equal'
        ? await request(`${path}/split?count=${encodeURIComponent(form.get('count'))}`)
        : await request(`${path}/split`, { method: 'POST', body: { groups: splitItemGroups(items.length, chosen) } });
      setSplit(result.split);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <details className="no-print split">
    <summary>Estimate a split bill</summary>
    <form className="stack" onSubmit={quote}>
      <label>Split by<select value={mode} onChange={(event) => { setMode(event.target.value); setSplit(null); }}>
        <option value="equal">Equal shares</option><option value="items" disabled={items.length < 2}>Items into two groups</option>
      </select></label>
      {mode === 'equal' ? <label>Number of shares<input type="number" name="count" defaultValue={2} min={2} max={20} required /></label> :
        <fieldset><legend>Items for the first share</legend>
          {items.map((item, index) => <label key={index} className="checkbox">
            <input type="checkbox" checked={chosen.has(index)} onChange={(event) => {
              const checked = event.target.checked;
              setChosen((previous) => {
                const next = new Set(previous);
                if (checked) next.add(index);
                else next.delete(index);
                return next;
              });
            }} />{item.quantity} × {item.name}
          </label>)}
        </fieldset>
      }
      <button className="secondary" disabled={busy}>Calculate shares</button>
      {error && <p className="error" role="alert">{error}</p>}
      {split && <ul className="lined" aria-live="polite">{split.shares.map((share, index) =>
        <li key={index}><span>{share.label}</span><strong>{money(share.totalPaise)}</strong></li>
      )}</ul>}
    </form>
  </details>;
}

export function Bill({ request, order, role, onClose, onPaid }) {
  const [bill, setBill] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const attempts = useRef(new Map());
  const dialog = useRef(null);
  const path = `/orders/${encodeURIComponent(order.id)}`;

  useEffect(() => {
    const controller = new AbortController();
    const node = dialog.current;
    node?.showModal();
    request(`${path}/bill`, { signal: controller.signal })
      .then(({ bill }) => { if (!controller.signal.aborted) setBill(bill); })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => {
      controller.abort();
      node?.close();
    };
  }, [request, path]);

  async function record(event, operation) {
    event.preventDefault();
    const formNode = event.currentTarget;
    const form = new FormData(formNode);
    setSaving(true);
    setError('');
    setNotice('');
    let fingerprint;
    let succeeded = false;
    try {
      const rawAmount = String(form.get('amount') || '').trim();
      const amountPaise = rawAmount ? positiveAmount(rawAmount) : undefined;
      const reason = String(form.get('reason') || '').trim();
      if (operation === 'refund' && (!amountPaise || !reason)) throw new Error('Enter a refund amount and reason.');
      const body = operation === 'refund'
        ? { amountPaise, reason }
        : { method: form.get('method'), ...(amountPaise ? { amountPaise } : {}) };
      fingerprint = JSON.stringify([operation, body]);
      if (!attempts.current.has(fingerprint)) attempts.current.set(fingerprint, operationKey());
      const { order: updated } = await request(`${path}/${operation}`, {
        method: 'PATCH', body, headers: { 'Idempotency-Key': attempts.current.get(fingerprint) },
      });
      succeeded = true;
      setBill((current) => ({
        ...current, paymentStatus: updated.paymentStatus,
        receiptNumber: updated.receiptNumber || current?.receiptNumber,
        paidPaise: updated.paidPaise ?? current?.paidPaise,
        balancePaise: updated.balancePaise ?? current?.balancePaise,
        refundedPaise: updated.refundedPaise ?? current?.refundedPaise,
      }));
      setNotice(operation === 'refund' ? 'External refund recorded.' : 'Payment received recorded.');
      formNode.reset();
      onPaid();
      const result = await request(`${path}/bill`);
      setBill(result.bill);
      attempts.current.delete(fingerprint);
    } catch (err) {
      if (!succeeded && err.status > 0 && err.status < 500) attempts.current.delete(fingerprint);
      setError(succeeded ? 'The transaction was saved, but the updated bill could not be loaded. Close and reopen it before recording another transaction.' : err.message);
    } finally {
      setSaving(false);
    }
  }

  const paid = bill?.paidPaise ?? (bill?.paymentStatus === 'paid' ? bill.totalPaise : 0);
  const balance = bill?.balancePaise ?? Math.max(0, (bill?.totalPaise ?? 0) - paid);
  const refunded = bill?.refundedPaise ?? 0;
  const receipt = bill?.receiptNumber && paid > 0;
  const staleAfterTransaction = !!notice && !!error;

  return <dialog ref={dialog} className="panel modal" onCancel={(event) => {
    event.preventDefault();
    if (!saving) onClose();
  }}>
    <div className="section-head no-print"><h2>Order bill</h2><button className="secondary" onClick={onClose} disabled={saving}>Close</button></div>
    {loading && <p role="status">Loading bill…</p>}
    {notice && <p role="status" className="notice no-print">{notice}</p>}
    {error && <p role="alert" className="error no-print">{error}</p>}
    {bill && <>
      <div className="print-sheet">
        <h2>{receipt ? 'Receipt' : 'Order bill'}</h2>
        <p>{order.tableName || 'Table order'} · {bill.receiptNumber || `Order ${String(bill.orderId || order.id).slice(-8)}`}</p>
        <ul className="lined">{(bill.items ?? []).map((item, index) =>
          <li key={index}><span>{item.quantity} × {item.name}</span><strong>{money(item.lineTotalPaise)}</strong></li>
        )}</ul>
        <dl className="amounts">
          <div><dt>Subtotal</dt><dd>{money(bill.subtotalPaise)}</dd></div>
          {bill.discountPaise > 0 && <div><dt>Discount</dt><dd>−{money(bill.discountPaise)}</dd></div>}
          {bill.serviceChargePaise > 0 && <div><dt>Service charge</dt><dd>{money(bill.serviceChargePaise)}</dd></div>}
          <div><dt>Tax</dt><dd>{money(bill.taxPaise)}</dd></div>
          <div><dt>Total</dt><dd>{money(bill.totalPaise)}</dd></div>
          {paid > 0 && <div><dt>Received</dt><dd>{money(paid)}</dd></div>}
          {refunded > 0 && <div><dt>Refunded</dt><dd>{money(refunded)}</dd></div>}
          <div><dt>Balance due</dt><dd>{money(balance)}</dd></div>
        </dl>
        <p>Payment: {statusLabel(bill.paymentStatus)}</p>
      </div>
      {order.status !== 'cancelled' && <SplitQuote request={request} path={path} items={bill.items ?? []} />}
      {order.status === 'served' && balance > 0 && !refunded && !staleAfterTransaction &&
        <form className="stack no-print" onSubmit={(event) => record(event, 'payment')}>
          <p className="muted">Record funds after they are received. This does not charge the customer.</p>
          <label>Received via<select name="method"><option value="cash">Cash</option><option value="terminal">External terminal</option></select></label>
          <label>Amount received (₹)<input name="amount" inputMode="decimal" placeholder={`Leave blank for full balance (${money(balance)})`} /></label>
          <button disabled={saving}>{saving ? 'Recording…' : 'Record payment received'}</button>
        </form>
      }
      {role === 'admin' && paid > refunded && !staleAfterTransaction && <details className="no-print split">
        <summary>Record an external refund</summary>
        <form className="stack" onSubmit={(event) => record(event, 'refund')}>
          <p className="muted">Record a refund only after it has been sent externally. This does not transfer any money.</p>
          <label>Refund amount (₹)<input name="amount" inputMode="decimal" required /></label>
          <label>Reason<input name="reason" maxLength={200} required /></label>
          <button className="secondary" disabled={saving}>Record refund</button>
        </form>
      </details>}
      <button className="secondary no-print" type="button" onClick={() => window.print()}>Print {receipt ? 'receipt' : 'bill'}</button>
    </>}
  </dialog>;
}
