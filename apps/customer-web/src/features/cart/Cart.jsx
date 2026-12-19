import React from 'react';
import { money } from '../../lib/format.mjs';
import { summarizeCart } from './cart.mjs';

export default function Cart({ cart, changeQuantity, onSubmit, submitting, uncertain, error }) {
  const { lines, itemCount, subtotalPaise } = summarizeCart(cart);
  return (
    <aside className="panel cart-panel" aria-labelledby="cart-title">
      <h2 id="cart-title" tabIndex={-1}>Your cart</h2>
      {!lines.length ? <p className="empty">Add a dish to get started.</p> : (
        <ul className="line-list">{lines.map((line) => (
          <li key={line.key}>
            <div className="line-meta">
              <strong>{line.name}</strong>
              {(line.variant || line.modifiers.length > 0) && <small>{[line.variant, ...line.modifiers].filter(Boolean).join(' · ')}</small>}
              {line.note && <small>Note: {line.note}</small>}
              <small>{line.quantity > 1 && <>{money(line.unitPricePaise)} each · </>}{money(line.lineTotalPaise)}</small>
            </div>
            <div className="quantity">
              {line.quantity > 1 && <button disabled={submitting || uncertain} type="button"
                aria-label={`Remove all ${line.name}`} onClick={() => changeQuantity(line.key, -line.quantity)}>Remove all</button>}
              <button disabled={submitting || uncertain} type="button" aria-label={`Remove one ${line.name}`} onClick={() => changeQuantity(line.key, -1)}>−</button>
              <span>{line.quantity}</span>
              <button disabled={submitting || uncertain || line.quantity >= 20} type="button" aria-label={`Add one ${line.name}`} onClick={() => changeQuantity(line.key, 1)}>+</button>
            </div>
          </li>
        ))}</ul>
      )}
      <div className="totals" aria-live="polite">{itemCount} {itemCount === 1 ? 'item' : 'items'} <strong>{money(subtotalPaise)}</strong></div>
      <p className="fine-print">Estimated subtotal. Final charges are calculated by the restaurant. Pay at the counter.</p>
      {error && <p className="notice error" role="alert">{error}</p>}
      <button type="button" className="primary full" disabled={!lines.length || submitting} onClick={onSubmit}>{submitting ? 'Sending to kitchen…' : uncertain ? 'Retry the same order' : 'Place order'}</button>
    </aside>
  );
}
