import React, { useState } from 'react';
import { useResource } from '../../hooks/useResource.js';
import { money, toPaise } from '../../lib/format.mjs';
import { matchesMenu, menuStation, menuStations } from './menu-filter.mjs';
import { optionsText, parseOptions, parseLabels, parsePrepMinutes } from './menu-fields.mjs';

function MenuForm({ request, current, onSaved, onCancel }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const get = (name) => String(form.get(name) ?? '').trim();
    setError('');
    setPending(true);
    try {
      const body = {
        name: get('name'), category: get('category'), description: get('description'),
        pricePaise: toPaise(get('price')), available: form.has('available'),
        variants: parseOptions(get('variants')), modifiers: parseOptions(get('modifiers')),
        imageUrl: get('imageUrl'), prepMinutes: parsePrepMinutes(get('prepMinutes')),
        tags: parseLabels(get('tags'), 'Tags'), allergens: parseLabels(get('allergens'), 'Allergens'),
        kitchenStation: get('kitchenStation') || 'Kitchen',
      };
      if (!body.name || !body.category) throw new Error('Name and category are required.');
      await request(current ? `/menu/${encodeURIComponent(current.id)}` : '/menu', {
        method: current ? 'PATCH' : 'POST', body,
      });
      onSaved();
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  return <form className="panel stack" onSubmit={submit}>
    <h3>{current ? 'Edit menu item' : 'New menu item'}</h3>
    <div className="two-columns">
      <label>Name<input name="name" maxLength={100} defaultValue={current?.name} required /></label>
      <label>Category<input name="category" maxLength={60} defaultValue={current?.category} required /></label>
    </div>
    <label>Description<textarea name="description" maxLength={500} defaultValue={current?.description} rows={2} /></label>
    <div className="two-columns">
      <label>Base price (₹)<input name="price" inputMode="decimal" defaultValue={current ? current.pricePaise / 100 : ''} required /></label>
      <label>Prep time (minutes)<input type="number" name="prepMinutes" min={1} max={180} defaultValue={current?.prepMinutes ?? ''} /></label>
      <label>Tags (comma separated)<input name="tags" defaultValue={current?.tags?.join(', ')} placeholder="Vegetarian, spicy" /></label>
      <label>Allergens (comma separated)<input name="allergens" defaultValue={current?.allergens?.join(', ')} placeholder="Dairy, nuts" /></label>
      <label>Kitchen station<input name="kitchenStation" maxLength={60} defaultValue={current?.kitchenStation || 'Kitchen'} placeholder="Kitchen" /></label>
    </div>
    <label>Image URL<input type="url" name="imageUrl" defaultValue={current?.imageUrl} placeholder="https://…" /></label>
    <div className="two-columns">
      <label>Variants<textarea name="variants" rows={3} defaultValue={optionsText(current?.variants)} placeholder={'Large | 30\nRegular | 0'} /></label>
      <label>Add-ons<textarea name="modifiers" rows={3} defaultValue={optionsText(current?.modifiers)} placeholder="Extra cheese | 25" /></label>
    </div>
    <p className="muted">Enter one option per line as “Name | Extra price in rupees”.</p>
    <label className="checkbox"><input name="available" type="checkbox" defaultChecked={current?.available ?? true} /> Available to order</label>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="actions">
      <button disabled={pending}>{pending ? 'Saving…' : 'Save item'}</button>
      <button type="button" className="secondary" onClick={onCancel} disabled={pending}>Cancel</button>
    </div>
  </form>;
}

export function MenuManager({ request }) {
  const { data, error, loading, refresh } = useResource(request, '/menu', 'items');
  const [editing, setEditing] = useState(null);
  const [pending, setPending] = useState(null);
  const [message, setMessage] = useState('');
  const [mutationError, setMutationError] = useState('');
  const [query, setQuery] = useState('');
  const [availability, setAvailability] = useState('');
  const [station, setStation] = useState('');
  const stations = menuStations(data ?? []);
  const activeStation = stations.includes(station) ? station : '';
  const items = (data ?? []).filter(item => matchesMenu(item, query, availability, activeStation));

  async function toggle(item) {
    setPending(item.id);
    setMutationError('');
    setMessage('');
    try {
      await request(`/menu/${encodeURIComponent(item.id)}`, {
        method: 'PATCH', body: { available: !item.available },
      });
      setMessage(`${item.name} is now ${item.available ? 'sold out' : 'available'}.`);
      refresh();
    } catch (err) {
      setMutationError(err.message);
    } finally {
      setPending(null);
    }
  }

  return <section className="stack">
    <div className="section-head"><div><h2>Menu</h2><p className="muted">Manage prices, options and availability.</p></div>
      <button onClick={() => setEditing({ item: null })}>New item</button></div>
    {editing && <MenuForm key={editing.item?.id || 'new'} current={editing.item} request={request}
      onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); setMessage('Menu item saved.'); refresh(); }} />}
    {message && <p className="notice" role="status">{message}</p>}
    {(error || mutationError) && <p className="error" role="alert">{error || mutationError}</p>}
    {loading && <p role="status">Loading menu…</p>}
    {!loading && !error && !(data?.length) && <p className="panel muted">No menu items yet.</p>}
    <div className="actions">
      <label>Search menu<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Dish, category or station" /></label>
      <label>Availability<select value={availability} onChange={event => setAvailability(event.target.value)}><option value="">All dishes</option><option value="available">Available</option><option value="sold-out">Sold out</option></select></label>
      {stations.length > 0 && <label>Kitchen station<select value={activeStation} onChange={event => setStation(event.target.value)}>
        <option value="">All stations</option>
        {stations.map(name => <option key={name} value={name}>{name}</option>)}
      </select></label>}
      {(query || availability || station) && <button type="button" className="secondary" onClick={() => { setQuery(''); setAvailability(''); setStation(''); }}>Clear menu filters</button>}
    </div>
    {!loading && !error && data?.length > 0 && <p role="status">Showing {items.length} of {data.length} dishes</p>}
    {!loading && !error && data?.length > 0 && !items.length && <p className="panel muted">No menu items match these filters.</p>}
    <div className="ticket-grid">
      {items.map((item) => <article className="panel stack" key={item.id}>
        <div className="section-head"><h3>{item.name}</h3><strong>{money(item.pricePaise)}</strong></div>
        <p className="muted">{item.category}{item.description ? ` · ${item.description}` : ''}</p>
        <p className="muted">Station: {menuStation(item)}</p>
        <span className={`pill ${item.available ? 'pill-good' : ''}`}>{item.available ? 'Available' : 'Sold out'}</span>
        <div className="actions">
          <button className="secondary" onClick={() => setEditing({ item })}>Edit</button>
          <button className="secondary" disabled={!!pending} onClick={() => toggle(item)}>{item.available ? 'Mark sold out' : 'Make available'}</button>
        </div>
      </article>)}
    </div>
  </section>;
}
