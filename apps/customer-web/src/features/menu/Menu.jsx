import { matchesMenuBudget } from './budget-filter.mjs';
import React, { useState } from 'react';
import { matchesPrepLimit } from './prep-filter.mjs';
import { matchesDish, sortDishes } from './search.mjs';
import { money } from '../../lib/format.mjs';

function MenuItem({ item, locked, onAdd }) {
  const [variant, setVariant] = useState('');
  const [modifiers, setModifiers] = useState([]);
  const [note, setNote] = useState('');
  const [expanded, setExpanded] = useState(false);
  const extras = (item.modifiers ?? []).filter((option) => modifiers.includes(option.name));
  const price = item.pricePaise + ((item.variants ?? []).find((option) => option.name === variant)?.deltaPaise ?? 0) +
    extras.reduce((sum, option) => sum + option.deltaPaise, 0);
  const hasOptions = Boolean(item.variants?.length || item.modifiers?.length);

  return (
    <li className="menu-card">
      {item.imageUrl && <img className="dish-photo" src={item.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />}
      <div className="menu-card-top">
        <div><h3>{item.name}</h3>{item.description && <p>{item.description}</p>}</div>
        <span className="price">{money(item.pricePaise)}</span>
      </div>
      {Boolean(item.tags?.length) && <ul className="dish-tags" aria-label="Dietary tags">
        {item.tags.map((tag) => <li key={tag}>{tag}</li>)}
      </ul>}
      {Boolean(item.allergens?.length) && <p><small>Contains: {item.allergens.join(', ')}</small></p>}
      {Number.isInteger(item.prepMinutes) && item.prepMinutes > 0 && <p><small>About {item.prepMinutes} min to prepare</small></p>}
      {!item.available ? <span className="pill sold-out">Sold out</span> : (
        <details open={expanded} onToggle={(event) => setExpanded(event.currentTarget.open)}>
          <summary aria-label={hasOptions ? 'Customize ' + item.name : 'Add ' + item.name + ' to cart'}>{hasOptions ? 'Customize and add' : 'Add to cart'}</summary>
          <form onSubmit={(event) => {
            event.preventDefault();
            if (locked) return;
            onAdd(item, { variant, modifiers, note });
            setExpanded(false);
            setVariant('');
            setModifiers([]);
            setNote('');
          }}>
            {!!item.variants?.length && (
              <label className="field">Variant
                <select value={variant} onChange={(event) => setVariant(event.target.value)}>
                  <option value="">Standard</option>
                  {item.variants.map((option) => <option key={option.name} value={option.name}>{option.name} ({money(item.pricePaise + option.deltaPaise)})</option>)}
                </select>
              </label>
            )}
            {!!item.modifiers?.length && <fieldset>
              <legend>Extras</legend>
              {item.modifiers.map((option) => <label className="check" key={option.name}>
                <input type="checkbox" checked={modifiers.includes(option.name)} onChange={(event) => {
                  const checked = event.currentTarget.checked;
                  setModifiers((current) => checked ? [...current, option.name] : current.filter((name) => name !== option.name));
                }} />
                {option.name} {option.deltaPaise !== 0 && `(${option.deltaPaise > 0 ? '+' : ''}${money(option.deltaPaise)})`}
              </label>)}
            </fieldset>}
            <label className="field">Kitchen note (optional)
              <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} placeholder="e.g. less spicy" />
            </label>
            <button type="submit" className="primary" disabled={locked}>Add {item.name} · {money(price)}</button>
          </form>
        </details>
      )}
    </li>
  );
}

export default function Menu({ items, locked, onAdd }) {
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('');
  const [tag, setTag] = useState('');
  const [prepLimit, setPrepLimit] = useState('');
  const [budget, setBudget] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const categories = [...new Set(items.map((item) => item.category || 'Menu'))];
  const tags = [...new Set(items.flatMap((item) => item.tags ?? []))].sort();
  const activeCategory = categories.includes(category) ? category : '';
  const activeTag = tags.includes(tag) ? tag : '';
  const search = query.trim().toLowerCase();
  const filtered = sortDishes(items.filter((item) => (!activeCategory || (item.category || 'Menu') === activeCategory) &&
    (!inStockOnly || item.available) &&
    (!activeTag || item.tags?.includes(activeTag)) &&
    matchesDish(item, search) && matchesPrepLimit(item, prepLimit) && matchesMenuBudget(item, budget)), sort);

  return (
    <section aria-labelledby="menu-title">
      <h2 id="menu-title">Menu</h2>
      <label className="field">Find a dish
        <input type="search" placeholder="Search dishes, tags or options…" value={query} onChange={(event) => setQuery(event.target.value)} />
        <small>Search names, categories, dietary tags and customization options.</small>
      </label>
      {categories.length > 1 && <div className="category-filters" aria-label="Menu categories">
        {['', ...categories].map((name) => (
          <button key={name} type="button" aria-pressed={activeCategory === name} onClick={() => setCategory(name)}>{name || 'All'}</button>
        ))}
      </div>}
      {!!tags.length && <label className="field">Dietary tags
        <select value={activeTag} onChange={(event) => setTag(event.target.value)}>
          <option value="">All tags</option>
          {tags.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
        </select>
      </label>}
      {items.some((item) => !item.available) && <label className="check">
        <input type="checkbox" checked={inStockOnly} onChange={(event) => setInStockOnly(event.target.checked)} />
        Hide sold-out dishes
      </label>}
      <label className="field">Estimated preparation within<select value={prepLimit} onChange={event => setPrepLimit(event.target.value)}><option value="">Any time</option><option value="10">10 minutes</option><option value="15">15 minutes</option><option value="30">30 minutes</option></select></label>
      <label className="field">Base dish price up to<select value={budget} onChange={event => setBudget(event.target.value)}><option value="">Any price</option><option value="10000">₹100</option><option value="20000">₹200</option><option value="30000">₹300</option><option value="50000">₹500</option></select><small>Customizations may cost extra.</small></label>
      <label className="field">Sort dishes
        <select value={sort} onChange={event => setSort(event.target.value)}>
          <option value="">Menu order</option><option value="price-low">Price: low to high</option>
          <option value="price-high">Price: high to low</option><option value="name">Name</option><option value="prep-fastest">Quickest preparation</option>
        </select>
      </label>
      {(query || category || tag || inStockOnly || sort || prepLimit || budget) && <div className="row">
        <p role="status">Showing {filtered.length} of {items.length} dishes</p>
        <button type="button" className="quiet" onClick={() => {
          setQuery(''); setCategory(''); setTag(''); setInStockOnly(false); setSort(''); setPrepLimit(''); setBudget('');
        }}>Clear menu filters</button>
      </div>}
      {!filtered.length && <p className="empty">{items.length ? 'No dishes match your search.' : 'No dishes are available yet.'}</p>}
      <ul className="menu-list">{filtered.map((item) => <MenuItem key={item.id} item={item} locked={locked} onAdd={onAdd} />)}</ul>
    </section>
  );
}
