const key = 'restaurant.staff.session';

export function readStaffSession() {
  try {
    const session = JSON.parse(sessionStorage.getItem(key));
    return typeof session?.token === 'string' && ['admin', 'kitchen', 'cashier'].includes(session?.user?.role) ? session : null;
  } catch {
    return null;
  }
}

export function writeStaffSession(session) {
  try {
    if (session) sessionStorage.setItem(key, JSON.stringify(session));
    else sessionStorage.removeItem(key);
  } catch {
    // Signing in still works in memory when storage is unavailable.
  }
}
