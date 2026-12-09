import React from 'react';
import { money, label } from '../../lib/format.mjs';

export function OrderTotals({ order }) {
  return (
    <dl className="bill-totals">
      <div><dt>Subtotal</dt><dd>{money(order.subtotalPaise)}</dd></div>
      {Number.isFinite(order.discountPaise) && order.discountPaise > 0 && <div><dt>Discount</dt><dd>−{money(order.discountPaise)}</dd></div>}
      {Number.isFinite(order.taxPaise) && <div><dt>Tax</dt><dd>{money(order.taxPaise)}</dd></div>}
      {Number.isFinite(order.serviceChargePaise) && order.serviceChargePaise > 0 && <div><dt>Service charge</dt><dd>{money(order.serviceChargePaise)}</dd></div>}
      <div className="bill-total"><dt>Total</dt><dd>{money(order.totalPaise)}</dd></div>
    </dl>
  );
}

export function OrderLines({ items = [] }) {
  return <ul className="line-list">{items.map((item, index) => (
    <li key={item.id ?? `${item.name}-${index}`}>
      <div className="line-meta">
        <strong>{item.name}</strong><small>{item.quantity} × {money(item.unitPricePaise)}</small>
        {(item.variant || item.modifiers?.length > 0) && <small>{[item.variant?.name ?? item.variant, ...(item.modifiers ?? []).map((option) => option.name ?? option)].filter(Boolean).join(' · ')}</small>}
        {item.note && <small>Note: {item.note}</small>}
      </div>
      <strong>{money(item.lineTotalPaise ?? item.quantity * item.unitPricePaise)}</strong>
    </li>
  ))}</ul>;
}

export default function Receipt({ bill }) {
  return (
    <section className="receipt" aria-labelledby="receipt-title">
      <h3 id="receipt-title">{bill.receiptNumber ? `Receipt ${bill.receiptNumber}` : 'Current bill'}</h3>
      {bill.paymentStatus && <p>Payment: {label(bill.paymentStatus)}</p>}
      <OrderLines items={bill.items} />
      <OrderTotals order={bill} />
      <button className="quiet" type="button" onClick={() => window.print()}>Print bill</button>
    </section>
  );
}
