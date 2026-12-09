# Verify a local restaurant flow

Tests create tables, staff, orders and accounting records. Do **not** point them
at a shared or real restaurant database. They don't charge or refund money.

## Run the HTTP integration test

Use Node.js 22 or newer. In a clean checkout, start separate Docker volumes and
choose unused local ports:

```sh
npm ci
MONGO_HOST_PORT=27028 REDIS_HOST_PORT=6388 docker compose -p qr-e2e up -d --wait

export MONGODB_URI=mongodb://127.0.0.1:27028/restaurant_qr_e2e
export REDIS_URL=redis://127.0.0.1:6388
export REDIS_PREFIX=qr-e2e
export CLIENT_ORIGINS=http://localhost:5173,http://localhost:5174
export PORT=4013
export TEST_API_URL=http://127.0.0.1:4013
export ADMIN_EMAIL=admin@fixture.example
export ADMIN_PASSWORD='local e2e fixture password'
npm --workspace backend run seed:demo

npm run dev:api &
api_pid=$!
curl --retry 20 --retry-connrefused --retry-delay 1 --fail "$TEST_API_URL/health"
QR_E2E=1 node --test backend/tests/integration/full-flow.test.js
```

The test checks role permissions, catalog changes, QR rotation, waiter requests,
order idempotency and isolation, Redis-backed live events, inventory and price
snapshots, kitchen status, equal and itemized splits, repeat-safe partial
payments and refunds, receipts, net revenue, and session revocation.

## Optional: verify both production web builds

While that API is running, keep the same seeded credentials and start both
previews. Vite captures API and customer URLs at build time:

```sh
VITE_API_URL="$TEST_API_URL" npm --workspace apps/customer-web run build
VITE_API_URL="$TEST_API_URL/api" VITE_CUSTOMER_URL=http://localhost:5173/ \
  npm --workspace apps/staff-dashboard run build

npm --workspace apps/customer-web run preview -- --port 5173 --strictPort &
customer_pid=$!
npm --workspace apps/staff-dashboard run preview -- --port 5174 --strictPort &
staff_pid=$!

# Install the optional browser tooling outside this repository.
browser_tools="$(mktemp -d)"
npm install --prefix "$browser_tools" playwright
"$browser_tools/node_modules/.bin/playwright" install chromium

QR_E2E=1 PLAYWRIGHT_MODULE="$browser_tools/node_modules/playwright" \
  node docs/workflows/browser-smoke.cjs
```

The browser smoke opens the staff workspace, generates the seeded table's QR,
opens its ordering URL in a narrow customer viewport, submits a custom item,
progresses the same order through the kitchen, and checks the split preview,
partial and full cash records, the customer receipt, and a staff refund record.
Set `BROWSER_EXECUTABLE` to use an existing compatible Chromium binary instead
of installing the Playwright-managed browser. Select different ports if the
default preview ports are taken, and set `TEST_CUSTOMER_URL` and
`TEST_STAFF_URL` to the corresponding local URLs.

On completion, stop the processes started above and remove only the disposable
Compose project:

```sh
kill "$api_pid"    # If started in this shell
kill "$customer_pid" "$staff_pid"    # If both previews were started
docker compose -p qr-e2e down --volumes
```
