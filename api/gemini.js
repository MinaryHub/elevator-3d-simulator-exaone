import {
  MAX_BODY_BYTES,
  UPSTREAM_TIMEOUT_MS,
  createRateLimiter,
  applyCorsAndPreflight
} from './_utils.js';

const checkRateLimit = createRateLimiter();

export default async function handler(req, res) {
  if (applyCorsAndPreflight(req, res, 'Content-Type, Authorization, x-goog-api-key') === 'handled') return;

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
    const rawModel = String(bodyObj.model || process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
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
