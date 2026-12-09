/* Optional acceptance test. Run only against a dedicated local demo database. */
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

function localUrl(raw) {
  const url = new URL(raw);
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) || url.protocol !== 'http:' ||
      url.username || url.password) {
    throw new Error('Browser smoke must use a disposable local HTTP environment.');
  }
  return url;
}

async function run() {
  if (process.env.QR_E2E !== '1') throw new Error('Set QR_E2E=1 for a disposable demo database.');
  const { ADMIN_EMAIL, ADMIN_PASSWORD, BROWSER_EXECUTABLE } = process.env;
  assert.ok(ADMIN_EMAIL && ADMIN_PASSWORD, 'Set seeded admin credentials.');
  const customer = localUrl(process.env.TEST_CUSTOMER_URL || 'http://localhost:5173/');
  const staff = localUrl(process.env.TEST_STAFF_URL || 'http://localhost:5174/');
  const browser = await chromium.launch({ headless: true, ...(BROWSER_EXECUTABLE ? { executablePath: BROWSER_EXECUTABLE } : {}) });
  const pageErrors = [];
  try {
    const state = await browser.newContext();
    const dashboard = await state.newPage();
    const guest = await state.newPage();
    await guest.setViewportSize({ width: 390, height: 844 });
    for (const page of [dashboard, guest]) {
      page.setDefaultTimeout(15000);
      page.on('pageerror', (error) => pageErrors.push(error.message));
    }

    await dashboard.goto(staff.href);
    await dashboard.getByLabel('Email').fill(ADMIN_EMAIL);
    await dashboard.getByLabel('Password').fill(ADMIN_PASSWORD);
    await dashboard.getByRole('button', { name: 'Sign in', exact: true }).click();
    await dashboard.getByRole('heading', { name: 'Order queue' }).waitFor();

    await dashboard.getByRole('button', { name: 'Tables & QR' }).click();
    const table = dashboard.locator('article').filter({ has: dashboard.getByRole('heading', { name: 'Demo Table 1' }) });
    await table.getByRole('button', { name: 'Show QR' }).click();
    const qr = dashboard.getByRole('img', { name: 'Ordering QR code for Demo Table 1' });
    await qr.waitFor();
    assert.match(await qr.getAttribute('src'), /^data:image\/png;base64,/);
    await dashboard.getByRole('button', { name: 'Close', exact: true }).click();
    const ordering = localUrl(await table.getByLabel('Ordering link').inputValue());
    assert.equal(ordering.origin, customer.origin);
    assert.ok(ordering.searchParams.has('table') || ordering.pathname.startsWith('/order/'));
    await dashboard.getByRole('button', { name: 'Orders', exact: true }).click();

    await guest.goto(ordering.href);
    await guest.getByRole('heading', { name: 'Paneer Tikka' }).waitFor();
    await guest.getByRole('searchbox').fill('paneer');
    await guest.getByText('Customize and add', { exact: true }).click();
    await guest.getByLabel('Variant').selectOption('Large');
    await guest.getByLabel('Kitchen note (optional)').fill('No onion, please');
    await guest.getByRole('button', { name: /Add Paneer Tikka/ }).click();
    await guest.getByRole('button', { name: 'Place order', exact: true }).click();
    await guest.getByRole('heading', { name: 'Order status' }).waitFor();
    const code = await guest.locator('.order-code code').textContent();
    assert.ok(code);
    const ticket = dashboard.locator('article').filter({ hasText: code.slice(-8).toUpperCase() });
    await ticket.getByText('Note: No onion, please').waitFor();
    for (const action of ['Accept order', 'Start preparing', 'Mark ready', 'Mark served']) {
      await ticket.getByRole('button', { name: action, exact: true }).click();
    }
    await guest.locator('[aria-current="step"]').filter({ hasText: 'Served' }).waitFor();
    await dashboard.locator('select').filter({ has: dashboard.locator('option[value=all]') }).selectOption('all');
    await ticket.getByRole('button', { name: 'View bill' }).click();

    const bill = dashboard.getByRole('dialog');
    await bill.getByText('Estimate a split bill', { exact: true }).click();
    await bill.getByRole('button', { name: 'Calculate shares' }).click();
    await bill.getByText('Guest 2', { exact: true }).waitFor();
    await bill.getByLabel('Amount received (₹)').fill('100');
    await bill.getByRole('button', { name: 'Record payment received' }).click();
    await bill.getByText(/^Payment: Partially Paid$/i).waitFor();
    await bill.getByRole('button', { name: 'Record payment received' }).click();
    await bill.getByText(/^Payment: Paid$/i).waitFor();
    await guest.getByRole('button', { name: 'View bill', exact: true }).click();
    await guest.getByRole('heading', { name: /^Receipt / }).waitFor();
    await guest.locator('.receipt').getByText(/^Payment: Paid$/i).waitFor();

    await bill.getByText('Record an external refund', { exact: true }).click();
    await bill.getByLabel('Refund amount (₹)').fill('10');
    await bill.getByLabel('Reason', { exact: true }).fill('Browser smoke fixture');
    await bill.getByRole('button', { name: 'Record refund', exact: true }).click();
    await bill.getByText(/^Payment: Partially Refunded$/i).waitFor();
    assert.deepEqual(pageErrors, []);
    console.log('Browser smoke passed: staff QR, guest menu and order, kitchen status, bill split, partial payment, receipt and external refund.');
  } finally {
    await browser.close();
  }
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
