import { validateMenuResponse } from './menu-response.mjs';

const base = (import.meta.env?.VITE_API_URL || import.meta.env?.VITE_API_BASE_URL || 'http://localhost:4000').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function createCustomerApi({ baseUrl = base, request = globalThis.fetch } = {}) {
  const root = baseUrl.replace(/\/+$/, '').replace(/\/api$/, '');
  const tablePath = (token) => '/api/public/tables/' + encodeURIComponent(token);
  const orderPath = (token, orderId) => tablePath(token) + '/orders/' + encodeURIComponent(orderId);

  async function send(path, { signal, method = 'GET', body, key } = {}) {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (key) headers['Idempotency-Key'] = key;
    const timeout = AbortSignal.timeout?.(15000);
    const requestSignal = signal && timeout && AbortSignal.any ? AbortSignal.any([signal, timeout]) : signal ?? timeout;
    const res = await request(root + path, {
      headers, method, signal: requestSignal, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new ApiError(data?.message || 'The restaurant is temporarily unavailable. Try again.', res.status);
    if (!data) throw new ApiError('Unexpected restaurant response. Try again.', res.status);
    return data;
  }

  return {
    settings: (signal) => send('/api/public/settings', { signal }),
    menu: async (token, signal) => validateMenuResponse(await send(tablePath(token) + '/menu', { signal })),
    placeOrder: (token, items, key) => send(tablePath(token) + '/orders', { body: { items }, key, method: 'POST' }),
    order: (token, id, signal) => send(orderPath(token, id), { signal }),
    bill: (token, id, signal) => send(orderPath(token, id) + '/bill', { signal }),
    requestAssistance: (token, reason) => send(tablePath(token) + '/assistance', { body: { reason }, method: 'POST' }),
  };
}

export const customerApi = createCustomerApi();
