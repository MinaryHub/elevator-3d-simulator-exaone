export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed. Use POST.' });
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
    const upstreamResp = await fetch(upstreamUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authHeader
      },
      body: payload
    });

    const text = await upstreamResp.text();
    const contentType = upstreamResp.headers.get('content-type') || 'application/json';
    res.setHeader('Content-Type', contentType);
    return res.status(upstreamResp.status).send(text);
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to reach EXAONE API upstream'
    });
  }
}
