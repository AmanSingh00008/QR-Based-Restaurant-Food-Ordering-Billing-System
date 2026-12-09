import React, { useState } from 'react';
import { useResource } from '../../hooks/useResource.js';

const fields = [
  { name: 'name', title: 'Restaurant name', type: 'text', size: 120, required: true },
  { name: 'address', title: 'Address', type: 'text', size: 300 },
  { name: 'logoUrl', title: 'Logo URL', type: 'url', size: 2048 },
  { name: 'gstNumber', title: 'GSTIN', type: 'text', size: 15 },
  { name: 'openingHours', title: 'Opening hours', type: 'text', size: 160 },
];

export function RestaurantSettings({ request }) {
  const { data, error, loading, refresh } = useResource(request, '/settings', 'settings');
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState('');
  const [saved, setSaved] = useState(false);

  async function save(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(fields.map(({ name }) => [name, String(form.get(name) || '').trim()]));
    setBusy(true);
    setIssue('');
    setSaved(false);
    try {
      await request('/settings', { method: 'PATCH', body });
      setSaved(true);
      refresh();
    } catch (err) {
      setIssue(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="stack">
    <div><h2>Restaurant settings</h2><p className="muted">Manage restaurant profile details.</p></div>
    {loading && <p role="status">Loading settings…</p>}
    {(issue || error) && <p className="error" role="alert">{issue || error}</p>}
    {saved && <p className="notice" role="status">Settings saved.</p>}
    {data && <form key={JSON.stringify(data)} className="panel stack" onSubmit={save}>
      <div className="two-columns">{fields.map(({ name, title, type, size, required }) => <label key={name}>{title}
        <input name={name} type={type} maxLength={size} required={required} defaultValue={data[name] || ''} />
      </label>)}</div>
      <p className="muted">Currency: {data.currency || 'INR'}</p>
      <div className="actions"><button disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button></div>
    </form>}
  </section>;
}
