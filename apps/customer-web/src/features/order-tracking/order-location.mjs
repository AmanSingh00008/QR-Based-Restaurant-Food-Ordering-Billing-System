export function readOrderLocation(search, pathname = '/') {
  const query = new URLSearchParams(search);
  const tablePath = /^\/order\/([^/]+)\/?$/.exec(pathname)?.[1];
  let qrToken = '';
  try {
    if (tablePath) qrToken = decodeURIComponent(tablePath);
  } catch {
    // Invalid URL encoding should show the missing QR instructions, not crash.
  }
  return {
    tableToken: query.get('table')?.trim() || qrToken,
    orderId: query.get('order')?.trim() ?? '',
  };
}

export function orderLocation(currentUrl, orderId) {
  const url = new URL(currentUrl);
  if (orderId) url.searchParams.set('order', orderId);
  else url.searchParams.delete('order');
  return url;
}
