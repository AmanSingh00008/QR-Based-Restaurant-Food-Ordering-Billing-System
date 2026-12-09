const base = (import.meta.env?.VITE_API_URL || 'http://localhost:4000/api').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function staffApi(path, { token, body, headers, method = 'GET', signal } = {}) {
  let response;
  try {
    response = await fetch(`${base}/staff${path}`, {
      method, signal,
      headers: {
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('Cannot reach the restaurant API. Check the connection and try again.', 0);
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(payload?.message || `Request failed (${response.status}).`, response.status);
  if (response.status === 204) return null;
  if (!payload) throw new ApiError('The API returned an unreadable response.', response.status);
  return payload;
}

export async function watchOrders(token, onUpdate, signal) {
  const response = await fetch(`${base}/staff/events`, {
    signal, headers: { Accept: 'text/event-stream', Authorization: `Bearer ${token}` },
  });
  if (!response.ok || !response.body) return;
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let unparsed = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      unparsed += value;
      if (unparsed.length > 16384) return;
      let boundary;
      while ((boundary = unparsed.indexOf('\n\n')) !== -1) {
        const frame = unparsed.slice(0, boundary);
        unparsed = unparsed.slice(boundary + 2);
        if (frame.startsWith('event: order\n')) onUpdate();
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
