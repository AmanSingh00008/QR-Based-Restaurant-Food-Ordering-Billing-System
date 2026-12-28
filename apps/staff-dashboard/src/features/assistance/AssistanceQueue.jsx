import React, { useState } from 'react';
import { compareRequests, validRequestTime, matchesRequestTable, isRequestWaiting, requestWaitMinutes } from './queue.mjs';
import { useResource } from '../../hooks/useResource.js';

export function AssistanceQueue({ request }) {
  const { data, error, loading, refresh } = useResource(request, '/assistance', 'requests', 5000);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [reason, setReason] = useState('');
  const [waiting, setWaiting] = useState('');
  const [issue, setIssue] = useState('');
  const pending = (data ?? []).filter(({ status }) => status !== 'resolved').sort(compareRequests);

  const now = Date.now();
  const visible = pending.filter(item => matchesRequestTable(item, query) && isRequestWaiting(item, waiting, now) && (!reason || (reason === 'bill' ? item.reason === 'bill' : item.reason !== 'bill')));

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
    <label className="compact">Find table<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
    <label className="compact">Request type<select value={reason} onChange={event => setReason(event.target.value)}>
      <option value="">All open requests</option><option value="bill">Bills</option><option value="assistance">Assistance</option>
    </select></label>
    <label className="compact">Waiting at least<select value={waiting} onChange={event => setWaiting(event.target.value)}><option value="">Any time</option><option value="5">5 minutes</option><option value="10">10 minutes</option><option value="20">20 minutes</option></select></label>
    <p role="status" className="muted">Showing {visible.length} of {pending.length} open requests</p>
    {loading && <p role="status">Loading requests…</p>}
    {(error || issue) && <p role="alert" className="error">{error || issue}</p>}
    {!loading && !error && !pending.length && <p className="panel muted">No open table requests.</p>}
    {!loading && !error && pending.length > 0 && !visible.length && <p className="panel muted">No requests match these filters.</p>}
    <div className="ticket-grid">{visible.map((item) => <article key={item.id} className="panel stack">
      <div className="section-head"><h3>{item.tableName}</h3><span className="pill">{item.reason === 'bill' ? 'Bill requested' : 'Assistance requested'}</span></div>
      {requestWaitMinutes(item, now) !== null ? <p><strong>{requestWaitMinutes(item, now)}m waiting</strong> · <time dateTime={validRequestTime(item.createdAt).toISOString()}>{validRequestTime(item.createdAt).toLocaleString()}</time></p> : <span className="muted">Request time unavailable</span>}
      <button className="secondary" disabled={busy} onClick={() => resolve(item.id)}>Mark resolved</button>
    </article>)}</div>
  </section>;
}
