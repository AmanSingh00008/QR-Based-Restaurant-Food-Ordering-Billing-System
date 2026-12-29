import React, { useEffect, useRef, useState } from 'react';
import { compareRequests, validRequestTime, matchesRequestTable, isRequestWaiting, requestWaitMinutes, confirmedResolution, unresolvedRequests, pruneConfirmedResolutions } from './queue.mjs';
import { useResource } from '../../hooks/useResource.js';

export function AssistanceQueue({ request }) {
  const { data, error, loading, refresh, lastUpdated } = useResource(request, '/assistance', 'requests', 5000);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [confirmed, setConfirmed] = useState(() => new Set());
  const [query, setQuery] = useState('');
  const [reason, setReason] = useState('');
  const [waiting, setWaiting] = useState('');
  const [issue, setIssue] = useState('');
  const [blockedSnapshot, setBlockedSnapshot] = useState(null);
  const awaitingRefresh = blockedSnapshot !== null && blockedSnapshot === lastUpdated;
  // Keep a verified success hidden until a fresh snapshot no longer lists the request.
  useEffect(() => {
    if (data) setConfirmed(previous => pruneConfirmedResolutions(previous, data));
  }, [data]);
  const pending = unresolvedRequests(data ?? [], confirmed).sort(compareRequests);

  const now = Date.now();
  const visible = pending.filter(item => matchesRequestTable(item, query) && isRequestWaiting(item, waiting, now) && (!reason || (reason === 'bill' ? item.reason === 'bill' : item.reason !== 'bill')));

  async function resolve(id) {
    if (inFlight.current || confirmed.has(id) || error || awaitingRefresh) return;
    inFlight.current = true;
    setBusy(true);
    setIssue('');
    try {
      const response = await request(`/assistance/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status: 'resolved' } });
      if (!confirmedResolution(response, id)) throw new Error('Could not confirm resolution. Check the refreshed queue.');
      setConfirmed(previous => new Set(previous).add(id));
      refresh();
    } catch (err) {
      setBlockedSnapshot(lastUpdated);
      setIssue(typeof err?.message === 'string' ? err.message : 'Could not confirm resolution. Check the refreshed queue.');
      refresh();
    } finally {
      inFlight.current = false;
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
    {lastUpdated && <p className="muted">Queue checked <time dateTime={lastUpdated.toISOString()}>{lastUpdated.toLocaleString()}</time>{error ? ' · Refresh failed; showing the last successful snapshot.' : ''}</p>}
    {error && <p role="alert" className="error">{error}</p>}
    {issue && <p role="alert" className="error">{issue}</p>}
    {!loading && !error && !pending.length && <p className="panel muted">No open table requests.</p>}
    {!loading && !error && pending.length > 0 && !visible.length && <p className="panel muted">No requests match these filters.</p>}
    <div className="ticket-grid">{visible.map((item) => <article key={item.id} className="panel stack">
      <div className="section-head"><h3>{item.tableName}</h3><span className="pill">{item.reason === 'bill' ? 'Bill requested' : 'Assistance requested'}</span></div>
      {requestWaitMinutes(item, now) !== null ? <p><strong>{requestWaitMinutes(item, now)}m waiting</strong> · <time dateTime={validRequestTime(item.createdAt).toISOString()}>{validRequestTime(item.createdAt).toLocaleString()}</time></p> : <span className="muted">Request time unavailable</span>}
      <button className="secondary" disabled={busy || Boolean(error) || awaitingRefresh} onClick={() => resolve(item.id)}>Mark resolved</button>
    </article>)}</div>
  </section>;
}
