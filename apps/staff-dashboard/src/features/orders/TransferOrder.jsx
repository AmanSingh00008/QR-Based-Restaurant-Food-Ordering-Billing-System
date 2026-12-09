import React, { useEffect, useRef, useState } from 'react';
import { useResource } from '../../hooks/useResource.js';

export function TransferOrder({ request, order, onClose, onSaved }) {
  const node = useRef(null);
  const { data, error, loading } = useResource(request, '/tables', 'tables');
  const [issue, setIssue] = useState('');
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const dialog = node.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  async function save(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const tableId = String(form.get('tableId') || '');
    const reason = String(form.get('reason') || '').trim();
    if (!tableId || !reason) return;
    setIssue('');
    setPending(true);
    try {
      await request(`/orders/${encodeURIComponent(order.id)}/table`, { method: 'PATCH', body: { tableId, reason } });
      onSaved();
    } catch (err) {
      setIssue(err.message);
    } finally {
      setPending(false);
    }
  }

  const options = (data ?? []).filter((table) => table.active && table.id !== order.tableId && table.name !== order.tableName);
  return <dialog ref={node} className="panel modal" aria-label="Transfer order" onCancel={(event) => {
    event.preventDefault();
    if (!pending) onClose();
  }}>
    <header className="section-head"><h2>Transfer order</h2><button className="secondary" disabled={pending} onClick={onClose}>Close</button></header>
    <p className="muted">Current table: {order.tableName}. Once moved, track this order using the new table’s QR link.</p>
    {loading && <p role="status">Loading active tables…</p>}
    {(error || issue) && <p role="alert" className="error">{error || issue}</p>}
    {!loading && !error && !options.length && <p>No other active tables.</p>}
    {options.length > 0 && <form className="stack" onSubmit={save}>
      <label>Move to<select name="tableId" required defaultValue=""><option value="" disabled>Choose a table</option>{options.map((table) =>
        <option value={table.id} key={table.id}>{table.name}</option>
      )}</select></label>
      <label>Reason<input name="reason" maxLength={200} required /></label>
      <button disabled={pending}>{pending ? 'Moving…' : 'Move order'}</button>
    </form>}
  </dialog>;
}
