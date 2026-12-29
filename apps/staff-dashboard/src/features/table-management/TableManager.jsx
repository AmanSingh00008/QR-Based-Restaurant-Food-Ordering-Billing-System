import React, { useEffect, useRef, useState } from 'react';
import { parseTableFields } from './table-fields.mjs';
import { sortTables } from './table-sort.mjs';
import { matchesTable } from './table-filter.mjs';
import QRCode from 'qrcode';
import { useResource } from '../../hooks/useResource.js';
import { tableUrl } from '../../lib/format.mjs';

function QRPreview({ table, url, onClose }) {
  const ref = useRef(null);
  const [image, setImage] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    const node = ref.current;
    node?.showModal();
    QRCode.toDataURL(url, { width: 320, margin: 4 })
      .then((result) => { if (active) setImage(result); })
      .catch(() => { if (active) setError('This link could not be encoded as a QR code.'); });
    return () => { active = false; node?.close(); };
  }, [url]);

  return <dialog ref={ref} className="panel modal"
    onCancel={(event) => { event.preventDefault(); onClose(); }}>
    <div className="section-head no-print"><h2>Table QR code</h2><button className="secondary" onClick={onClose}>Close</button></div>
    {error && <p role="alert" className="error">{error}</p>}
    <div className="print-sheet qr-sheet">
      <h2>{table.name}</h2>
      <p>Scan to open the menu and order.</p>
      {image ? <img src={image} alt={`Ordering QR code for ${table.name}`} width="320" height="320" /> : !error && <p>Generating QR code…</p>}
    </div>
    {image && <button className="secondary no-print" onClick={() => window.print()}>Print QR</button>}
  </dialog>;
}

function TableCard({ table, locked, onToggle, onEdit, onRotate, onQR }) {
  const [copied, setCopied] = useState(false);
  let link;
  try { if (table.token) link = tableUrl(table.token, import.meta.env.VITE_CUSTOMER_URL || undefined); } catch { /* show config error below */ }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
      window.prompt('Copy this table link:', link);
    }
  }

  return <article className="panel stack">
    <div className="section-head"><h3>{table.name}</h3><span className={`pill ${table.active ? 'pill-good' : ''}`}>{table.active ? 'Active' : 'Disabled'}</span></div>
    {table.capacity && <p className="muted">Seats: {table.capacity}</p>}
    {link ? <label>Ordering link<input readOnly value={link} onFocus={(event) => event.target.select()} /></label>
      : <p className="muted">Ordering link unavailable. Verify the customer URL and table token.</p>}
    <div className="actions">
      {link && <button className="secondary" onClick={copy}>{copied ? 'Copied' : 'Copy link'}</button>}
      {link && table.active && <button className="secondary" onClick={() => onQR({ table, url: link })}>Show QR</button>}
      <button className="secondary" disabled={locked} onClick={() => onEdit(table)}>Edit table</button>
      {link && <button className="secondary" disabled={locked} onClick={() => onRotate(table)}>Regenerate QR</button>}
      <button className="secondary" disabled={locked} onClick={() => onToggle(table)}>{table.active ? 'Disable' : 'Enable'}</button>
    </div>
  </article>;
}

export function TableManager({ request }) {
  const { data, error, loading, refresh } = useResource(request, '/tables', 'tables');
  const [editing, setEditing] = useState(null);
  const [formVersion, setFormVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState('');
  const [message, setMessage] = useState('');
  const [qr, setQR] = useState(null);
  const [minimumSeats, setMinimumSeats] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('name');
  const tables = sortTables((data ?? []).filter(table => matchesTable(table, query, status, minimumSeats)), sort);

  async function save(body, table, rotate = false) {
    setBusy(true);
    setIssue('');
    setMessage('');
    try {
      const path = table ? `/tables/${encodeURIComponent(table.id)}` : '/tables';
      await request(rotate ? `${path}/rotate-token` : path, {
        method: table && !rotate ? 'PATCH' : 'POST', ...(body ? { body } : {}),
      });
      setMessage(rotate ? 'New QR generated. The previous link is no longer valid.' : table ? 'Table updated.' : 'New table created.');
      setEditing(null);
      setFormVersion((n) => n + 1);
      refresh();
    } catch (err) {
      setIssue(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="stack">
    <header><h2>Tables & QR codes</h2><p className="muted">Print a QR for each active table. For customers’ phones, set the customer URL to a reachable host, not localhost.</p></header>
    <form className="panel table-form" key={editing?.id || `new-${formVersion}`} onSubmit={(event) => {
      event.preventDefault();
      if (busy) return;
      const form = new FormData(event.currentTarget);
      try {
        const fields = parseTableFields(form.get('name'), form.get('capacity'));
        save(fields, editing);
      } catch (error) {
        setMessage('');
        setIssue(error.message);
      }
    }}>
      <label>{editing ? 'Edit table name' : 'New table name'}<input name="name" maxLength={80} defaultValue={editing?.name} placeholder="Patio 3" required /></label>
      <label>Seats<input name="capacity" type="number" min={1} max={99} required defaultValue={editing?.capacity || 4} /></label>
      <button disabled={busy}>{editing ? 'Save table' : 'Create table'}</button>
      {editing && <button type="button" className="secondary" disabled={busy} onClick={() => setEditing(null)}>Cancel</button>}
    </form>
    {message && <p role="status" className="notice">{message}</p>}
    {(error || issue) && <p role="alert" className="error">{error || issue}</p>}
    {loading && <p role="status">Loading tables…</p>}
    {!loading && !error && !(data?.length) && <p className="panel muted">No tables yet.</p>}
    <div className="actions">
      <label>Find table<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Table name" /></label>
      <label>Minimum seats<select value={minimumSeats} onChange={event => setMinimumSeats(event.target.value)}><option value="">Any capacity</option>{Array.from({length: 12}, (_, index) => index + 1).map(seats => <option key={seats} value={seats}>{seats}+</option>)}</select></label>
      <label>Sort tables<select value={sort} onChange={event => setSort(event.target.value)}><option value="name">Table name</option><option value="capacity">Largest capacity</option></select></label>
      <label>Table status<select value={status} onChange={event => setStatus(event.target.value)}>
        <option value="">All tables</option><option value="active">Active</option><option value="disabled">Disabled</option>
      </select></label>
      {(query || status || minimumSeats || sort !== 'name') && <button type="button" className="secondary" onClick={() => {
        setQuery(''); setStatus(''); setMinimumSeats(''); setSort('name');
      }}>Reset table filters</button>}
    </div>
    {!loading && !error && data?.length > 0 && <p role="status">Showing {tables.length} of {data.length} tables{tables.length === 0 ? ' — no tables match your filters.' : ''}</p>}
    <div className="ticket-grid">{tables.map((table) => <TableCard key={table.id} table={table} locked={busy} onQR={setQR}
      onToggle={() => {
        if (!table.active || window.confirm(`Disable ${table.name}? Customers will not be able to order from its link.`)) save({ active: !table.active }, table);
      }}
      onEdit={setEditing}
      onRotate={() => {
        if (window.confirm(`Regenerate the QR for ${table.name}? The previous QR and link will stop working.`)) save(undefined, table, true);
      }}
    />)}</div>
    {qr && <QRPreview {...qr} onClose={() => setQR(null)} />}
  </section>;
}
