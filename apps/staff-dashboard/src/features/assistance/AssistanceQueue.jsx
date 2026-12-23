import React, { useState } from 'react';
import { compareRequests } from './queue.mjs';
import { useResource } from '../../hooks/useResource.js';

export function AssistanceQueue({ request }) {
  const { data, error, loading, refresh } = useResource(request, '/assistance', 'requests', 5000);
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState('');
  const pending = (data ?? []).filter(({ status }) => status !== 'resolved').sort(compareRequests);

  async function resolve(id) {
    setBusy(true);
    setIssue('');
    try {
      await request(`/assistance/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status: 'resolved' } });
      refresh();
    } catch (err) {
      setIssue(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="stack">
    <div className="section-head"><div><h2>Table requests</h2><p className="muted">See where customers need assistance or have asked for a bill.</p></div>
      <button className="secondary" onClick={refresh}>Refresh</button></div>
    {loading && <p role="status">Loading requests…</p>}
    {(error || issue) && <p role="alert" className="error">{error || issue}</p>}
    {!loading && !error && !pending.length && <p className="panel muted">No open table requests.</p>}
    <div className="ticket-grid">{pending.map((item) => <article key={item.id} className="panel stack">
      <div className="section-head"><h3>{item.tableName}</h3><span className="pill">{item.reason === 'bill' ? 'Bill requested' : 'Assistance requested'}</span></div>
      {item.createdAt && <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>}
      <button className="secondary" disabled={busy} onClick={() => resolve(item.id)}>Mark resolved</button>
    </article>)}</div>
  </section>;
}
