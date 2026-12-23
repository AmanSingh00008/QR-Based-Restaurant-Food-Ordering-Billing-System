import React from 'react';
import { useResource } from '../../hooks/useResource.js';
import { paidShare } from './metrics.mjs';
import { downloadSummary } from './report-csv.mjs';
import { money } from '../../lib/format.mjs';

export function Reports({ request }) {
  const { data, loading, error, refresh, lastUpdated } = useResource(request, '/reports', 'report');
  return <section className="stack">
    <div className="section-head"><div><h2>Sales snapshot</h2><p className="muted">Total activity across all restaurant orders.</p></div>
      <div className="row"><button className="secondary" onClick={refresh}>Refresh</button>
      <button className="secondary" disabled={!data} onClick={() => downloadSummary(data)}>Export CSV</button></div></div>
    {loading && <p role="status">Loading reports…</p>}
    {lastUpdated && <p className="muted">Snapshot loaded <time dateTime={lastUpdated.toISOString()}>{lastUpdated.toLocaleString()}</time>{error ? ' · Refresh failed; showing last successful snapshot.' : ''}</p>}
    {error && <p role="alert" className="error">{error}</p>}
    {data && <dl className="metrics">
      <div className="panel"><dt>Orders</dt><dd>{data.orders}</dd></div>
      <div className="panel"><dt>Paid orders</dt><dd>{data.paidOrders}</dd></div>
      <div className="panel"><dt>Paid order share</dt><dd>{paidShare(data) == null ? '—' : `${paidShare(data)}%`}</dd></div>
      <div className="panel"><dt>Recorded revenue</dt><dd>{money(data.revenuePaise)}</dd></div>
    </dl>}
  </section>;
}
