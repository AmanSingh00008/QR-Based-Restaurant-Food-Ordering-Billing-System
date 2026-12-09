# Restaurant API

Base URL for development: `http://localhost:4000`. Request and response bodies use JSON unless specified. Errors have a `message` and the matching HTTP status. Prices and totals are integer paise.

## Customer

- `GET /api/public/settings`: display profile.
- `GET /api/public/tables/:token/menu`: active table, categories and menu items.
- `POST /api/public/tables/:token/orders`: create an order with `items` containing `itemId`, `quantity`, and optional `variant`, `modifiers` and `note`. Send the same `Idempotency-Key` with an identical retry.
- `GET /api/public/tables/:token/orders/:orderId`: track a known order for that table.
- `GET /api/public/tables/:token/orders/:orderId/bill`: itemized totals and receipt number where available.
- `POST /api/public/tables/:token/assistance`: send `{ "reason": "assistance" }` or `{ "reason": "bill" }`.

## Staff

Use `POST /api/staff/login` with `email` and `password`, then pass the issued `Authorization: Bearer <token>` until expiry or logout. `GET /api/staff/me` checks the session and `POST /api/staff/logout` revokes it.

- All staff: `GET /api/staff/orders`, `GET /api/staff/events` (authenticated Server-Sent Events).
- Admin and kitchen: `PATCH /api/staff/orders/:id/status`.
- Admin and cashier: `GET /api/staff/orders/:id/bill`, `PATCH /api/staff/orders/:id/payment`, `GET /api/staff/reports`, `GET /api/staff/assistance`, `PATCH /api/staff/assistance/:id`.
- Admin: list/create/update `/api/staff/menu`, `/api/staff/tables`, `/api/staff/users`; rotate a QR with `POST /api/staff/tables/:id/rotate-token`; manage `/api/staff/settings` with GET/PATCH.

The order state proceeds through placed, accepted, preparing, ready and served. Cancellation is limited to eligible unpaid states and requires a reason. Payments are manual cash or terminal records, not gateway instructions.

### Additional billing and order operations

- `PATCH /api/staff/orders/:id/table` (admin): transfer an eligible order to `{tableId,reason}`.
- `GET /api/staff/orders/:id/split?count=2`: equal split quote; `POST /api/staff/orders/:id/split` with `{groups:[[0],[1]]}` quotes a split by line index. Quotes do not charge anything.
- To record a partial manual payment, include `amountPaise` and an `Idempotency-Key`; omit the amount to record the remaining balance.
- `PATCH /api/staff/orders/:id/refund` (admin) records a refund performed externally. Include `amountPaise`, a reason, and an `Idempotency-Key`. It never calls a payment provider.
