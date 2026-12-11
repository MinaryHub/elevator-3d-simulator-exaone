export const MAX_BODY_BYTES = 64 * 1024;
export const RATE_WINDOW_MS = 60_000;
export const RATE_LIMIT_MAX = 20;
export const UPSTREAM_TIMEOUT_MS = 25_000;

export function createRateLimiter() {
  const ipHits = new Map();
  return function checkRateLimit(req) {
    const fwd = req.headers['x-forwarded-for'];
    const ip =
      (Array.isArray(fwd) ? fwd[0] : String(fwd || '')).split(',')[0].trim() ||
      req.socket?.remoteAddress ||
      'unknown';
    const now = Date.now();
    const list = (ipHits.get(ip) || []).filter(ts => now - ts < RATE_WINDOW_MS);
    if (list.length >= RATE_LIMIT_MAX) {
      return { allowed: false, retryAfter: Math.ceil((RATE_WINDOW_MS - (now - list[0])) / 1000) };
    }
    list.push(now);
    ipHits.set(ip, list);
    if (ipHits.size > 500) {
      for (const [k, v] of ipHits) {
        if (v.every(ts => now - ts >= RATE_WINDOW_MS)) ipHits.delete(k);
      }
    }
    return { allowed: true };
  };
}

export function resolveAllowedOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return null;
  const host = req.headers.host;
  const configured = (process.env.ALLOWED_ORIGIN || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  if (configured.includes('*') || configured.includes(origin)) return origin;
  if (host) {
    try {
      const parsed = new URL(origin);
      if (parsed.host === host || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
        return origin;
      }
    } catch {
      return false;
    }
  }
  return false;
}

export function applyCorsAndPreflight(req, res, allowHeaders) {
  const allowedOrigin = resolveAllowedOrigin(req);
  if (allowedOrigin === false) {
    res.status(403).json({ error: 'Origin not allowed. Configure ALLOWED_ORIGIN if calling cross-origin.' });
    return 'handled';
  }
  if (allowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', allowHeaders);

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return 'handled';
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed. Use POST.' });
    return 'handled';
  }
  return 'ok';
}
