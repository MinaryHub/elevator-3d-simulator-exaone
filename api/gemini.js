export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-goog-api-key');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed. Use POST.' });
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
    const bodyObj = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const rawModel = String(bodyObj.model || process.env.GEMINI_MODEL || 'gemini-3.8-flash').trim();
    const safeModel = rawModel.replace(/[^a-zA-Z0-9._-]/g, '');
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
      body: JSON.stringify(geminiBody)
    });

    const text = await upstreamResp.text();
    res.setHeader('Content-Type', upstreamResp.headers.get('content-type') || 'application/json');
    return res.status(upstreamResp.status).send(text);
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to reach Gemini API upstream'
    });
  }
}
