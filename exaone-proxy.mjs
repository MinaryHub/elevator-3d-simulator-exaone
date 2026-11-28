import http from 'node:http';

const PORT = Number(process.env.PORT || 8787);
const EXAONE_UPSTREAM = process.env.EXAONE_API_URL || 'https://api.exaone.ai/v1/chat/completions';

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-goog-api-key');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    res.writeHead(405, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'POST only' }));
    return;
  }

  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks).toString('utf8');

    if (req.url?.startsWith('/api/gemini')) {
      const parsed = JSON.parse(body || '{}');
      const model = String(parsed.model || 'gemini-3.8-flash').replace(/[^a-zA-Z0-9._-]/g, '');
      const key =
        req.headers['x-goog-api-key'] ||
        (typeof req.headers.authorization === 'string' ? req.headers.authorization.replace(/^Bearer\s+/i, '').trim() : '') ||
        process.env.GEMINI_API_KEY ||
        '';
      const upstream = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const upstreamResp = await fetch(upstream, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(parsed.payload || parsed)
      });
      const text = await upstreamResp.text();
      res.writeHead(upstreamResp.status, { 'Content-Type': upstreamResp.headers.get('content-type') || 'application/json' });
      res.end(text);
      return;
    }

    if (req.url?.startsWith('/v1/chat/completions') || req.url?.startsWith('/api/exaone')) {
      const auth = req.headers.authorization || (process.env.EXAONE_API_KEY ? `Bearer ${process.env.EXAONE_API_KEY}` : '');
      const upstreamResp = await fetch(EXAONE_UPSTREAM, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(auth ? { Authorization: auth } : {})
        },
        body
      });
      const text = await upstreamResp.text();
      res.writeHead(upstreamResp.status, { 'Content-Type': upstreamResp.headers.get('content-type') || 'application/json' });
      res.end(text);
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Supported routes: POST /api/exaone, POST /v1/chat/completions, POST /api/gemini' }));
  } catch (err) {
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }));
  }
});

server.listen(PORT, () => {
  console.log(`AI CORS Proxy listening on http://localhost:${PORT} (/api/exaone & /api/gemini)`);
});
