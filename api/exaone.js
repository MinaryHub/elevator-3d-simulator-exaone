import {
  MAX_BODY_BYTES,
  UPSTREAM_TIMEOUT_MS,
  createRateLimiter,
  applyCorsAndPreflight
} from './_utils.js';

const checkRateLimit = createRateLimiter();

export default async function handler(req, res) {
  if (applyCorsAndPreflight(req, res, 'Content-Type, Authorization') === 'handled') return;

  const rl = checkRateLimit(req);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfter));
    return res.status(429).json({ error: `Rate limit exceeded. Retry in ${rl.retryAfter}s.` });
  }

  const upstreamUrl = process.env.EXAONE_API_URL || 'https://api.exaone.ai/v1/chat/completions';
  const authHeader =
    req.headers.authorization ||
    (process.env.EXAONE_API_KEY ? `Bearer ${process.env.EXAONE_API_KEY}` : '');

  if (!authHeader) {
    return res.status(401).json({
      error: 'Missing EXAONE API key. Provide an Authorization Bearer token or set EXAONE_API_KEY in Vercel Environment Variables.'
    });
  }

  try {
    const payload = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
    if (Buffer.byteLength(payload, 'utf8') > MAX_BODY_BYTES) {
      return res.status(413).json({ error: `Payload exceeds maximum allowed size (${MAX_BODY_BYTES} bytes).` });
    }

    const upstreamResp = await fetch(upstreamUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authHeader
      },
      body: payload,
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)
    });

    const text = await upstreamResp.text();
    const contentType = upstreamResp.headers.get('content-type') || 'application/json';
    res.setHeader('Content-Type', contentType);
    return res.status(upstreamResp.status).send(text);
  } catch (err) {
    const isTimeout = err && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return res.status(isTimeout ? 504 : 502).json({
      error: isTimeout
        ? `EXAONE API upstream timed out after ${UPSTREAM_TIMEOUT_MS / 1000}s`
        : (err instanceof Error ? err.message : 'Failed to reach EXAONE API upstream')
    });
  }
}
