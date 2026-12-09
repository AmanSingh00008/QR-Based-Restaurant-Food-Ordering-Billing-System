import React, { useState } from 'react';
import { useResource } from '../../hooks/useResource.js';
import { statusLabel } from '../../lib/format.mjs';

const roles = ['admin', 'kitchen', 'cashier'];

function StaffForm({ request, current, onSaved, onCancel }) {
  const [issue, setIssue] = useState('');
  const [busy, setBusy] = useState(false);
  const protectedAdmin = current?.role === 'admin';

  async function save(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (key) => String(form.get(key) || '');
    const password = value('password');
    setIssue('');
    setBusy(true);
    try {
      await request(current ? `/users/${encodeURIComponent(current.id)}` : '/users', {
        method: current ? 'PATCH' : 'POST',
        body: {
          name: value('name').trim(), email: value('email').trim(),
          role: protectedAdmin ? 'admin' : value('role'),
          active: protectedAdmin ? current.active : form.has('active'),
          ...(password ? { password } : {}),
        },
      });
      onSaved();
    } catch (error) {
      setIssue(error.message);
    } finally {
      setBusy(false);
    }
  }

  return <form className="panel stack" onSubmit={save}>
    <h3>{current ? 'Edit staff member' : 'New staff member'}</h3>
    <div className="two-columns">
      <label>Name<input name="name" defaultValue={current?.name} maxLength={80} required /></label>
      <label>Email<input name="email" type="email" defaultValue={current?.email} maxLength={254} required /></label>
    </div>
    <label>Role<select name="role" defaultValue={current?.role || 'cashier'} disabled={protectedAdmin}>
      {roles.map((role) => <option key={role} value={role}>{statusLabel(role)}</option>)}
    </select></label>
    <label>{current ? 'New password (optional)' : 'Password'}
      <input name="password" type="password" minLength={12} maxLength={128} autoComplete="new-password" required={!current} />
    </label>
    <label className="checkbox"><input name="active" type="checkbox" disabled={protectedAdmin} defaultChecked={current?.active ?? true} /> Account enabled</label>
    {issue && <p role="alert" className="error">{issue}</p>}
    <div className="actions"><button disabled={busy}>{busy ? 'Saving…' : 'Save staff member'}</button><button type="button" className="secondary" disabled={busy} onClick={onCancel}>Cancel</button></div>
  </form>;
}

export function StaffManager({ request }) {
  const { data, error, loading, refresh } = useResource(request, '/users', 'users');
  const [editing, setEditing] = useState(null);
  const [saved, setSaved] = useState(false);

  return <section className="stack">
    <div className="section-head"><div><h2>Staff accounts</h2><p className="muted">Manage who can access the restaurant dashboard.</p></div>
      <button onClick={() => { setEditing({ user: null }); setSaved(false); }}>New staff member</button></div>
    {editing && <StaffForm key={editing.user?.id || 'new'} request={request} current={editing.user} onCancel={() => setEditing(null)}
      onSaved={() => { setEditing(null); setSaved(true); refresh(); }} />}
    {saved && <p role="status" className="notice">Staff member saved.</p>}
    {loading && <p role="status">Loading staff…</p>}
    {error && <p role="alert" className="error">{error}</p>}
    <div className="ticket-grid">{(data ?? []).map((user) => <article className="panel stack" key={user.id}>
      <div className="section-head"><h3>{user.name}</h3><span className={`pill ${user.active ? 'pill-good' : ''}`}>{user.active ? 'Enabled' : 'Disabled'}</span></div>
      <p className="muted">{user.email} · {statusLabel(user.role)}</p>
      <div className="actions"><button className="secondary" onClick={() => { setEditing({ user }); setSaved(false); }}>Edit {user.name}</button></div>
    </article>)}</div>
  </section>;
}
