# Product Requirements Document (PRD)

## QR-Based Restaurant Food Ordering & Billing System

**Product type:** Restaurant web application  
**Technology:** MERN Stack (MongoDB, Express.js, React.js, Node.js)  
**Primary use case:** Customer table par laga QR code scan karke menu dekhe, food order kare, order counter aur kitchen tak live pohonche, aur final bill/payment manage ho.

---

## 1. Product Summary

Restaurant mein customer ko waiter ka wait na karna pade. Har table par ek unique QR code hoga. Customer QR scan karega aur usi table ka digital menu mobile browser mein khul jayega. Customer items select karega, customizations/add-ons choose karega, order place karega aur apna live order status dekh sakega.

Placed order turant counter dashboard aur kitchen display par jayega. Counter staff order accept aur bill manage karega; chef kitchen ticket ko prepare/ready mark karega. System taxes, discounts, service charge aur payment ke saath final invoice generate karega.

---

## 2. Goals

- Table ordering ka waiting time kam karna.
- Wrong orders aur manual communication errors kam karna.
- Customer, counter aur kitchen ke beech real-time status sync karna.
- Billing, taxes aur payment ko accurate aur auditable banana.
- Restaurant manager ko menu, tables, staff aur sales reports manage karne dena.

### Success Metrics

- QR scan se order placement tak average time.
- Orders accepted within 2 minutes.
- Kitchen preparation time per item/category.
- Cancelled/wrong order rate.
- Digital-order adoption percentage.
- Daily sales, tax, discount and payment-mode reconciliation.

---

## 3. Users and Roles

### Customer

- QR scan karega.
- Menu browse, search aur filter karega.
- Food customize karke cart mein add karega.
- Order place, order status track aur bill/payment karega.
- Waiter call, feedback aur digital receipt use kar sakta hai.

### Counter Staff

- New orders dekhega aur accept/reject karega.
- Customer request par order edit/cancel karega.
- Payment receive, discount apply aur invoice print/share karega.
- Table orders merge ya split karega.

### Chef / Kitchen Staff

- Kitchen Display System (KDS) par station-wise tickets dekhega.
- Ticket ko `Preparing`, `Ready` ya `Unavailable` mark karega.
- Special instructions aur allergy notes dekhega.

### Restaurant Admin / Manager

- Menu, price, category, stock, table, QR code, tax aur offers manage karega.
- Staff roles and permissions manage karega.
- Sales, payments, orders, stock alerts aur reports dekhega.
- Audit logs aur refunds review karega.

---

## 4. End-to-End Customer Flow

1. Customer table par QR code scan karta hai.
2. System QR token validate karta hai aur table-specific menu kholta hai.
3. Customer menu categories dekhta hai: Starter, Main Course, Drinks, Dessert, etc.
4. Customer item choose karta hai; size, spice level, add-ons aur special instructions select kar sakta hai.
5. Customer cart review karta hai. System item price, add-ons, taxes and applicable charges dikhata hai.
6. Customer `Place Order` karta hai.
7. Order state `Placed` hoti hai aur customer ko order number milta hai.
8. Counter staff order accept karta hai.
9. Kitchen ko relevant station ticket milta hai.
10. Chef `Preparing` aur phir `Ready` update karta hai.
11. Customer ko live status dikhta hai: Placed → Accepted → Preparing → Ready → Served.
12. Customer counter par ya online payment karta hai.
13. System invoice/receipt generate karta hai aur order `Completed` hota hai.

---

## 5. Functional Requirements

### 5.1 QR and Table Management

- Har table ke liye unique QR code generate hoga.
- QR code mein raw table ID expose nahi hoga; signed/tokenized URL use hoga.
- Disabled table ka QR order allow nahi karega.
- Admin table number, capacity, active/inactive status aur QR regenerate kar sakta hai.
- QR URL example: `https://restaurant-domain.com/order/<secure-table-token>`.

### 5.2 Customer Menu

- Mobile-first responsive UI.
- Category-wise browsing and keyword search.
- Veg/non-veg, spicy, vegan, gluten-free, bestseller and allergen tags.
- Item image, description, base price, preparation estimate and availability.
- Variants: half/full, small/medium/large, portion size, etc.
- Add-ons/modifiers: extra cheese, toppings, sides, spice level, cooking preference.
- Out-of-stock item clearly unavailable hoga aur cart mein add nahi hoga.
- Language support recommended: English, Hindi and restaurant-configured languages.

### 5.3 Cart and Checkout

- Cart table session se linked hoga.
- Customer quantity change/remove kar sakta hai.
- Each item par special note allowed hoga, e.g. “less spicy”, “no onion”.
- Cart mein item subtotal, discount, taxes, service charge and grand total dikhna chahiye.
- Duplicate submit rokne ke liye idempotency key ya disabled submit state use hogi.
- Order place hone par unique order number dikhna chahiye.

### 5.4 Order Management

- Order fields: order number, table, customer session, items, notes, totals, status, timestamps, payment status.
- Counter ko new-order sound/visual alert mile.
- Counter filters: New, Accepted, Preparing, Ready, Served, Paid, Cancelled, delayed.
- Counter authorized reason ke saath order edit/cancel kar sakta hai.
- Price, quantity, discount, cancellation aur refund changes ka audit log mandatory hoga.
- Table transfer, order merge and bill split supported honge.

### 5.5 Kitchen Display System (KDS)

- Counter accepted order se station-wise kitchen tickets banenge.
- Example stations: Main Kitchen, Bar, Dessert, Tandoor.
- Chef sirf apne assigned station ke tickets dekhega.
- Ticket par table number, order number, item list, quantity, notes, allergens, elapsed time and priority dikhegi.
- Chef actions: `Start Preparing`, `Ready`, `Unavailable`.
- Ready status counter aur customer UI par instantly update hoga.
- Delayed tickets ko timer-based warning milegi.
- Optional kitchen-printer integration future enhancement ho sakta hai.

### 5.6 Billing and Payments

- Item-level price snapshot order create hote hi save hoga. Menu price later change hone se old order bill affect nahi hoga.
- Calculation:
  - Item total = (base price + variant price + add-ons) × quantity
  - Subtotal = all item totals ka sum
  - Grand total = subtotal − discounts + service charge + applicable taxes + rounding
- Tax setup category/item level par configurable hoga: CGST, SGST, IGST or other local taxes.
- Discounts: coupon, flat discount, percentage discount, manager-approved manual discount.
- Payment modes: Cash, UPI, Card, QR payment gateway, Pay at Counter.
- Payment states: Pending, Partially Paid, Paid, Failed, Refunded.
- Bill split options: equal split, item-wise split, partial payment.
- Sequential invoice number, tax breakup and restaurant details ke saath printable/shareable receipt generate honi chahiye.
- Completed financial orders delete nahi honge; cancellation/refund records create honge.

### 5.7 Admin Panel

- Restaurant profile: name, logo, address, GST/tax number, currency, opening hours.
- Menu category and item CRUD.
- Modifiers, variants, add-ons and allergen tags management.
- Item stock/availability toggle.
- Tables and QR code management.
- Staff management and role-based access control.
- Tax, service charge, offers, coupons and discount limits configuration.
- Dashboard: orders, sales, average order value, top items, payment split and cancellations.
- Reports export: daily sales, tax, payment settlement, discount, staff activity and item performance.

---

## 6. Order and Payment Statuses

### Order Status

- `Draft` — customer cart; order not created yet.
- `Placed` — customer submitted order; counter action pending.
- `Accepted` — counter confirmed order; kitchen ticket created.
- `Preparing` — kitchen has started preparation.
- `Ready` — all required items are ready.
- `Served` — order delivered to customer/table.
- `Completed` — order paid and closed.
- `Cancelled` — order cancelled with reason.
- `Refunded` — paid amount refunded partially or fully.

### Payment Status

- `Pending`
- `Partially Paid`
- `Paid`
- `Failed`
- `Refunded`

System only valid state transitions allow karega. Example: `Placed` se directly `Completed` tabhi hoga jab staff flow/payment policy allow kare.

---

## 7. Real-Time Requirements

Socket.IO use karke following updates real time mein honi chahiye:

- `order.created` — counter ko new order.
- `order.accepted` — customer aur kitchen ko accepted update.
- `ticket.created` — relevant kitchen station ko ticket.
- `ticket.updated` — counter/customer ko kitchen progress.
- `order.status.changed` — all permitted screens par status update.
- `payment.updated` — counter/customer invoice and payment state update.
- `menu.stock.changed` — customer menu par live out-of-stock state.
- `waiter.requested` — counter/staff alert.

Socket rooms recommended:

- Restaurant room
- Counter room
- Table room
- Kitchen station room
- Individual order room

---

## 8. MERN Technical Architecture

### Frontend

- React + Vite + TypeScript.
- React Router for customer, staff and admin routes.
- TanStack Query/React Query for API cache and server state.
- Socket.IO client for live updates.
- Responsive PWA support so customer can use it without installing an app.
- Separate layouts for customer mobile UI, counter dashboard and kitchen display.

### Backend

- Node.js + Express.js + TypeScript.
- REST APIs for standard CRUD and payment operations.
- Socket.IO server for live order events.
- Mongoose for MongoDB models and validation.
- Zod/Joi/express-validator for request validation.
- JWT access + refresh token authentication for staff/admin users.
- RBAC middleware for role checks.

### Database

- MongoDB Atlas or self-hosted MongoDB.
- Important indexes: restaurantId, tableId, order status, createdAt, payment status, kitchen station.
- Atomic inventory/order actions where required.
- Daily backups and retention policy.

### Optional Infrastructure

- Redis for caching, rate limiting and background queues.
- BullMQ for invoice mail/WhatsApp message, reports and retryable jobs.
- Docker for local and production deployment.
- Object storage for menu images.
- Centralized error tracking and structured logs.

---

## 9. Core Database Collections

### `restaurants`

- name, logo, address, phone, tax/GST profile, currency, opening hours, service charge rules.

### `users`

- restaurantId, name, phone/email, password hash, role, active status, permissions.

### `tables`

- restaurantId, table number/label, capacity, QR token, active status, current session.

### `menuCategories`

- restaurantId, name, description, display order, active status.

### `menuItems`

- restaurantId, categoryId, name, description, image, base price, variants, modifiers, allergy tags, kitchen station, stock state, active status.

### `orders`

- restaurantId, order number, tableId, guest session, line-item snapshots, order status, payment status, subtotal, discount, taxes, charges, grand total, timestamps.

### `kitchenTickets`

- orderId, station, items, status, priority, preparation timings, chef/staff actions.

### `payments`

- orderId, amount, method, gateway reference, payment status, paid at, refund details.

### `invoices`

- orderId, invoice number, billing snapshot, tax breakup, receipt URL.

### `auditLogs`

- restaurantId, actorId, action, target type/id, previous value, new value, reason, timestamp.

---

## 10. API Requirements

### Customer/Public APIs

- `GET /api/public/tables/:token/menu` — table-validated menu.
- `POST /api/public/sessions` — guest session create/restore.
- `POST /api/public/orders` — create order.
- `GET /api/public/orders/:orderNumber` — customer order status.
- `POST /api/public/orders/:id/waiter-request` — call waiter.
- `POST /api/public/payments/intent` — online payment initiation.
- `POST /api/public/payments/webhook` — payment gateway confirmation.

### Staff/Admin APIs

- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `GET /api/orders`
- `PATCH /api/orders/:id/status`
- `PATCH /api/orders/:id`
- `POST /api/orders/:id/cancel`
- `POST /api/orders/:id/payments`
- `POST /api/orders/:id/refunds`
- `GET /api/kitchen/tickets`
- `PATCH /api/kitchen/tickets/:id`
- CRUD APIs for menus, categories, modifiers, tables, users, tax rules and offers.
- `GET /api/reports/daily-sales`
- `GET /api/reports/payments`
- `GET /api/audit-logs`

---

## 11. Security and Reliability Requirements

- HTTPS mandatory in production.
- QR token signed/random and revocable hoga.
- Staff passwords securely hash honge using bcrypt/argon2.
- JWT refresh flow and secure cookie strategy for staff sessions.
- Customer QR session cannot access admin/staff APIs.
- Every API par input validation and authorization check.
- Rate limiting on public checkout, login and payment endpoints.
- Payment webhook signature verify karna mandatory.
- Sensitive data logs mein store nahi hoga.
- Restaurant data multi-tenant isolation ke saath query hoga; every staff request restaurantId scope mein rahega.
- Database backup, failed event retry and monitoring required.

---

## 12. Important Edge Cases

- Customer ka internet disconnect ho jaye after submit: idempotency key se duplicate order avoid hoga.
- Item cart mein tha but checkout ke time stock out ho gaya: order block karke customer ko clear message dena hai.
- Kitchen item unavailable mark kare: counter/customer ko immediately alternate item or cancellation option mile.
- Payment successful but frontend timeout: webhook payment confirm karega; counter bhi recheck kar sakega.
- Multiple customers same table se order kare: same table session/order policy configurable honi chahiye.
- Menu price change after an order: existing order line-item snapshot unchanged rahega.
- Partially prepared order cancel: manager approval and audit reason mandatory.
- Split bill after partial payment: remaining amount accurately recalculate hoga.

---

## 13. Recommended Add-ons

### High-Value Add-ons

- Call waiter button.
- Multi-language menu.
- Digital receipt through SMS/WhatsApp/email.
- Customer feedback/rating after payment.
- Coupon and loyalty points.
- Happy-hour and time-based menu pricing.
- Table reservation integration.
- Takeaway and delivery mode along with dine-in.
- Ingredient-level inventory and low-stock alerts.
- Kitchen printer integration.

### Future / Phase 2

- AI-based item recommendations.
- Sales forecasting and demand prediction.
- Multiple outlets/branches with centralized admin.
- Accounting software integration.
- WhatsApp ordering link.
- Customer CRM and marketing campaigns.
- Offline-first counter/KDS synchronization.

---

## 14. Version 1 Scope and Delivery Plan

### Phase 1: Foundation

- Restaurant, staff roles, tables and QR generation.
- Menu/category/item/variant/modifier management.
- Customer QR menu and cart.

### Phase 2: Ordering Workflow

- Order creation and counter dashboard.
- Kitchen tickets and live Socket.IO events.
- Order status tracking for customer.

### Phase 3: Billing

- Tax and discount rules.
- Cash, UPI and card/payment gateway flow.
- Invoice, receipt, cancellation and refund audit logs.

### Phase 4: Operations and Quality

- Reports, dashboard and export.
- Security hardening, tests, monitoring and backup.
- Feedback, waiter call and optional loyalty features.

---

## 15. Version 1 Acceptance Criteria

- Customer QR scan karne ke baad correct active table menu open hota hai.
- Customer variants, add-ons and notes ke saath order successfully place kar sakta hai.
- Counter ko new order real time mein milta hai.
- Counter accept karte hi kitchen station ticket create hota hai.
- Chef ka status update customer aur counter ko refresh ke bina dikhai deta hai.
- Bill mein subtotal, discount, taxes, service charge and total correct calculate hote hain.
- Payment record aur invoice order ke saath save hote hain.
- Out-of-stock items order nahi ho sakte.
- Unauthorized user admin/kitchen/counter actions access nahi kar sakta.
- Cancellation, discount, price override and refund audit log mein record hote hain.
- Daily sales report completed, cancelled and refunded order values ko payment mode ke saath reconcile karta hai.

---

## 16. Final Recommendation

Version 1 ko dine-in QR ordering, live counter-kitchen workflow, accurate billing and role-based administration par focus karke launch karein. Iske baad loyalty, inventory, delivery, multi-branch and AI recommendations ko phased manner mein add karna best rahega.
