import http from 'node:http';

const PORT = Number(process.env.PORT || 8787);
const UPSTREAM = process.env.EXAONE_API_URL || 'https://api.exaone.ai/v1/chat/completions';

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method !== 'POST' || !req.url?.startsWith('/v1/chat/completions')) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'POST /v1/chat/completions only' }));
    return;
  }

  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks).toString('utf8');

    const auth = req.headers.authorization || (process.env.EXAONE_API_KEY ? `Bearer ${process.env.EXAONE_API_KEY}` : '');
    const upstreamResp = await fetch(UPSTREAM, {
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
  } catch (err) {
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }));
  }
});

server.listen(PORT, () => {
  console.log(`EXAONE CORS Proxy listening on http://localhost:${PORT}/v1/chat/completions -> ${UPSTREAM}`);
});
