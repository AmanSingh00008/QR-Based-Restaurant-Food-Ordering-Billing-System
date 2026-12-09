const prefix = 'qr-restaurant:pending-order:';
const orderPrefix = 'qr-restaurant:last-order:';

export function readPendingOrder(storage, token) {
  if (!token) return null;
  try {
    const value = JSON.parse(storage.getItem(prefix + token));
    return value && Array.isArray(value.cart) && value.cart.length > 0 &&
      typeof value.key === 'string' && value.key && typeof value.payload === 'string' && value.payload
      ? value : null;
  } catch {
    return null;
  }
}

export function savePendingOrder(storage, token, attempt) {
  try {
    if (attempt) storage.setItem(prefix + token, JSON.stringify(attempt));
    else storage.removeItem(prefix + token);
  } catch {
    // Private mode or storage restrictions must not block checkout.
  }
}

export function readLastOrder(storage, token) {
  try {
    return token && storage.getItem(orderPrefix + token);
  } catch {
    return null;
  }
}

export function saveLastOrder(storage, token, orderId) {
  try {
    storage.setItem(orderPrefix + token, orderId);
  } catch {
    // Order tracking still works with the order URL.
  }
}
