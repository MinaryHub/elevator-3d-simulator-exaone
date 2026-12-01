const MAX_BODY_BYTES = 64 * 1024;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 20;
const UPSTREAM_TIMEOUT_MS = 25_000;
const ipHits = new Map();

function checkRateLimit(req) {
  const fwd = req.headers['x-forwarded-for'];
  const ip = (Array.isArray(fwd) ? fwd[0] : String(fwd || '')).split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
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
}

function resolveAllowedOrigin(req) {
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

export default async function handler(req, res) {
  const allowedOrigin = resolveAllowedOrigin(req);
  if (allowedOrigin === false) {
    return res.status(403).json({ error: 'Origin not allowed. Configure ALLOWED_ORIGIN if calling cross-origin.' });
  }
  if (allowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-goog-api-key');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed. Use POST.' });
  }

  const rl = checkRateLimit(req);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfter));
    return res.status(429).json({ error: `Rate limit exceeded. Retry in ${rl.retryAfter}s.` });
  }

  const headerKey =
    req.headers['x-goog-api-key'] ||
    (typeof req.headers.authorization === 'string'
      ? req.headers.authorization.replace(/^Bearer\s+/i, '').trim()
      : '');
  const apiKey = headerKey || process.env.GEMINI_API_KEY || '';

  if (!apiKey) {
    return res.status(401).json({
      error: 'Missing Gemini API key. Provide x-goog-api-key header or set GEMINI_API_KEY in Vercel Environment Variables.'
    });
  }

  try {
    const rawStr = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
    if (Buffer.byteLength(rawStr, 'utf8') > MAX_BODY_BYTES) {
      return res.status(413).json({ error: `Payload exceeds maximum allowed size (${MAX_BODY_BYTES} bytes).` });
    }
    const bodyObj = typeof req.body === 'string' ? JSON.parse(rawStr || '{}') : (req.body || {});
    const rawModel = String(bodyObj.model || process.env.GEMINI_MODEL || 'gemini-3.8-flash').trim();
    const safeModel = rawModel.replace(/[^a-zA-Z0-9._-]/g, '');
    if (!safeModel) {
      return res.status(400).json({ error: 'Invalid Gemini model ID.' });
    }
    const geminiBody = bodyObj.payload || {
      systemInstruction: bodyObj.systemInstruction,
      contents: bodyObj.contents,
      generationConfig: bodyObj.generationConfig
    };

    const upstreamUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(safeModel)}:generateContent`;
    const upstreamResp = await fetch(upstreamUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify(geminiBody),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)
    });

    const text = await upstreamResp.text();
    res.setHeader('Content-Type', upstreamResp.headers.get('content-type') || 'application/json');
    return res.status(upstreamResp.status).send(text);
  } catch (err) {
    const isTimeout = err && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return res.status(isTimeout ? 504 : 502).json({
      error: isTimeout
        ? `Gemini API upstream timed out after ${UPSTREAM_TIMEOUT_MS / 1000}s`
        : (err instanceof Error ? err.message : 'Failed to reach Gemini API upstream')
    });
  }
}
