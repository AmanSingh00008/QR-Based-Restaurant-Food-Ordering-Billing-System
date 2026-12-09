# QR Restaurant Ordering & Billing

A QR-based restaurant ordering system with two React apps, one Express API, MongoDB storage and Redis for staff sessions, request limits and order notifications.

## Run on your computer

Requires Node.js 22+ and Docker Compose (or running MongoDB and Redis services).

```bash
npm ci
docker compose up -d
cp backend/.env.example backend/.env
```

Set `ADMIN_EMAIL` and a unique `ADMIN_PASSWORD` (at least 12 characters) in `backend/.env`. Do not commit that file. Run `npm run seed:demo` for an admin account, a sample menu and a table, or `npm --workspace backend run create:admin` for an empty restaurant.

Use three terminals from the repository root:

```bash
npm run dev:api
npm run dev:customer
npm run dev:staff
```

- Staff: http://localhost:5174
- Customer demo: http://localhost:5173/?table=demo-table-1
- API health: http://localhost:4000/health

For a phone to scan a table QR, localhost must be replaced by an address reachable from the phone. Configure `VITE_CUSTOMER_URL` in the staff app, `VITE_API_URL` in both apps, and the API's allowed `CLIENT_ORIGINS`. Use HTTPS outside loopback development. Print new QRs after rotating tokens.

## Try it

1. Sign into the staff dashboard as admin. Create a table, copy its QR link, and open the link as a customer. Admins can manage staff accounts, restaurant details, menus, availability and table QR codes.
2. Choose food and any add-ons, adjust the cart, and place the order. The server validates availability and prices; repeated submits with the same idempotency key don't create another order.
3. In the staff queue, accept the order, start preparing, mark it ready, then served. The customer page tracks status. Customer assistance and bill requests are available from the table page.
4. Record a cash or external-terminal payment and print the bill. This records a payment collected elsewhere; it does not charge a card or contact a gateway.

## Verify

```bash
npm test
npm run build
```

Run the integration tests against a disposable local database only. See the workflow docs for the live verification instructions and the API notes for endpoints.

## Scope and operation

- The app uses a single restaurant per deployment. MongoDB is the source of truth for historical order line prices, bills and order history. Currency amounts use integer paise.
- Redis must be running. It does not hold the only copy of order or bill data. Use a protected Redis instance; do not expose MongoDB or Redis to the public internet.
- Tax, discounts and service charge default to zero. Set the deployment's approved basis-point rates on the API, and confirm local invoicing requirements before commercial use.
- The payment gateway is deliberately not implemented. There are no live payment keys or transactions. Review the remaining requirements in the original [product spec](Restaurant_prd.md) before rollout. The original `services/api` scaffold is not the runtime API; use `backend`.

### Before using this in a real restaurant

This version includes station grouping, not separate station-restricted tickets. It does not merge multiple existing orders, accept coupon codes, or upload menu images to object storage. Basic sales totals can be exported as CSV; item-level tax reconciliation, gapless statutory numbering and legal invoice formatting need additional work. Restaurant profile text is editable; multilingual translations and multi-restaurant tenancy are not built in.
