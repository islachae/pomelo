const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { cleanup } = require('./ai.cjs');
function createBridge({ fetchImpl, clock = Date.now } = {}) {
  const token = crypto.randomBytes(24).toString('hex');
  const sessionId = crypto.randomUUID();
  const createdAt = Date.now();
  const events = [];
  const seen = new Set();
  let seq = 0;
  let stopSequence = 0;
  let startSequence = 0;
  let startRequestedAt = 0;
  let startClientId = null;
  let stopRequestedAt = 0;
  const captureClients = new Map();
  function captureState() {
    const fresh = [...captureClients.values()].filter(c => ["stopped","error"].includes(c.state) || clock() - c.updatedAt <= 8000);
    const active = fresh.find(c => c.state === "listening") || fresh.find(c => c.state === "starting");
    return { state: active?.state || fresh.sort((a,b) => b.updatedAt-a.updatedAt)[0]?.state || (captureClients.size ? "unknown" : "stopped") };
  }
  let aiBusy = false;
  let lastAI = 0;
  let openaiKey = ''; // Session memory only. Never returned, logged, or written to disk.
  const server = http.createServer(async (req, res) => {
    const origin = req.headers.origin;
    const local = 'http://localhost:4318';
    const allowed = !origin || origin === local || origin === 'null' || origin === 'https://www.figma.com' || origin === 'https://www.figma.com:443';
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const json = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
    if (!['localhost:4318', '127.0.0.1:4318'].includes(req.headers.host) || !allowed) return json(403, { error: 'Origin or Host rejected' });
    if (origin) { res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin'); }
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
    const url = new URL(req.url, local);
    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html', 'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'" });
      return res.end(fs.readFileSync(path.join(__dirname, 'index.html')));
    }
    // Pairing material only goes to this page's same-origin fetch, never a cross-origin caller.
    if (req.method === 'GET' && url.pathname === '/pair') {
      if (req.headers['sec-fetch-site'] !== 'same-origin' || (origin && origin !== local)) return json(403, { error: 'Open the local helper page to pair' });
      return json(200, { token, sessionId, createdAt });
    }
    if (req.headers.authorization !== 'Bearer ' + token) return json(401, { error: 'Pairing code missing or invalid' });
    if (Date.now() - createdAt > 5 * 3600000) { openaiKey = ''; return json(410, { error: 'Session expired; restart helper' }); }
    if (req.method === 'POST' && url.pathname === '/control/stop') {
      stopSequence++; stopRequestedAt = Date.now();
      return json(202, {requested:true});
    }
    if (req.method === 'POST' && url.pathname === '/control/start') {
      if (['starting','listening'].includes(captureState().state)) return json(409,{error:'Microphone already active'});
      const candidate = [...captureClients.entries()].sort((a,b)=>b[1].updatedAt-a[1].updatedAt)[0];
      if (!candidate) return json(409,{error:'Open the browser helper first'});
      startClientId = candidate[0]; startSequence++; startRequestedAt = Date.now();
      return json(202,{requested:true});
    }
    if (req.method === 'GET' && url.pathname === '/control') {
      return json(200, {stopSequence, stopRequestedAt, startSequence, startRequestedAt, startClientId});
    }
    if (req.method === 'GET' && url.pathname === '/ai-status') {
      return json(200, { configured: !!openaiKey, verified: false });
    }
    if (req.method === 'POST' && url.pathname === '/ai-key') {
      // A paired Figma iframe can inspect status, but only the local helper can set/clear the key.
      if (req.headers['sec-fetch-site'] !== 'same-origin' || origin !== local) return json(403, { error: 'Set the key on the local helper page only' });
      if (!String(req.headers['content-type']).startsWith('application/json')) return json(415, { error: 'Expected JSON' });
      try {
        let raw = '';
        for await (const part of req) { raw += part; if (raw.length > 2048) return json(413, { error: 'Request too large' }); }
        const input = JSON.parse(raw);
        raw = '';
        if (input.clear === true) { openaiKey = ''; return json(200, { configured: false, verified: false }); }
        if (typeof input.key !== 'string' || !/^sk-[A-Za-z0-9_-]{16,1000}$/.test(input.key)) return json(400, { error: 'Enter an OpenAI API secret key, not a Figma token or pairing code' });
        openaiKey = input.key;
        input.key = '';
        return json(200, { configured: true, verified: false });
      } catch { return json(400, { error: 'Invalid key request' }); }
    }
    if (req.method === 'POST' && url.pathname === '/cleanup') {
      if (!openaiKey) return json(409, { error: 'Enter an OpenAI key in the browser helper first.' });
      if (aiBusy || Date.now() - lastAI < 3000) return json(429, { error: 'Wait for the current AI request before trying again.' });
      let input;
      try {
        let raw = '';
        for await (const part of req) { raw += part; if (raw.length > 20000) return json(413, { error: 'Transcript too large' }); }
        input = JSON.parse(raw);
      } catch { return json(400, { error: 'Invalid cleanup request' }); }
      if (input.approved !== true || typeof input.original !== 'string' || !input.original.trim() || input.original.length > 4000) return json(400, { error: 'Explicit request with 1–4000 character transcript required.' });
      aiBusy = true; lastAI = Date.now();
      try { return json(200, await cleanup({ key: openaiKey, original: input.original, fetchImpl })); }
      catch (error) { return json(502, { error: error.message }); }
      finally { aiBusy = false; }
    }
    if (req.method === 'POST' && url.pathname === '/capture') {
      if (req.headers['sec-fetch-site'] !== 'same-origin' || origin !== local) return json(403, {error:'Use the local helper'});
      if (!String(req.headers['content-type']).startsWith('application/json')) return json(415, {error:'Expected JSON'});
      try {
        let raw = '';
        for await (const part of req) { raw += part; if (raw.length > 1024) return json(413, {error:'Request too large'}); }
        const input = JSON.parse(raw);
        if (typeof input.clientId !== 'string' || !/^[a-zA-Z0-9-]{1,64}$/.test(input.clientId) || !Number.isSafeInteger(input.sequence) || input.sequence < 1 || !['starting','listening','stopped','error'].includes(input.state)) return json(400, {error:'Invalid capture state'});
        const previous = captureClients.get(input.clientId);
        if (previous && input.sequence <= previous.sequence) return json(409, {error:'Stale capture state'});
        if (!previous && captureClients.size >= 100) return json(429, {error:'Too many helper tabs; restart helper'});
        captureClients.set(input.clientId, {state:input.state, sequence:input.sequence, updatedAt:clock()});
        return json(200, captureState());
      } catch { return json(400, {error:'Invalid capture state'}); }
    }
    if (req.method === 'GET' && url.pathname === '/events') {
      const after = Number(url.searchParams.get('after') || 0);
      if (!Number.isSafeInteger(after) || after < 0 || after > seq) return json(400, { error: 'Invalid cursor' });
      if (events.length && after < events[0].seq - 1) return json(409, { error: 'Transcript history expired; reconnect' });
      return json(200, { sessionId, now: Date.now(), capture: captureState(), events: events.filter(e => e.seq > after) });
    }
    if (req.method === 'POST' && url.pathname === '/segments') {
      try {
        let raw = '';
        for await (const part of req) { raw += part; if (raw.length > 16000) { json(413, { error: 'Segment too large' }); return; } }
        const s = JSON.parse(raw);
        if (s.sessionId !== sessionId || typeof s.id !== 'string' || s.id.length > 100 || typeof s.text !== 'string' || !s.text.trim() || s.text.length > 4000 ||
            !Number.isSafeInteger(s.startedAt) || !Number.isSafeInteger(s.endedAt) || s.startedAt < createdAt || s.endedAt < s.startedAt || s.endedAt > Date.now() + 2000 || Date.now() - s.endedAt > 60000 || s.endedAt - s.startedAt > 120000) return json(400, { error: 'Invalid timestamped segment' });
        if (seen.has(s.id)) return json(200, { duplicate: true });
        if (seen.size >= 5000) return json(429, { error: 'Session limit reached; restart helper' });
        seen.add(s.id);
        events.push({ seq: ++seq, id: s.id, text: s.text.trim(), startedAt: s.startedAt, endedAt: s.endedAt, timing: 'browser-event-estimate' });
        if (events.length > 1000) events.shift();
        return json(201, { seq });
      } catch { return json(400, { error: 'Malformed segment' }); }
    }
    return json(404, { error: 'Not found' });
  });
  const keyExpiry = setTimeout(() => { openaiKey = ''; }, 5 * 3600000);
  keyExpiry.unref();
  server.on('close', () => { openaiKey = ''; clearTimeout(keyExpiry); });
  return { server, token, sessionId, createdAt };
}
if (require.main === module) {
  const { server } = createBridge();
  server.on('error', error => { console.error('Helper failed:', error.message); process.exitCode = 1; });
  server.listen(4318, '127.0.0.1', () => console.log('Here microphone helper: http://localhost:4318 — open in Chrome; audio starts only after consent and Start.'));
}
module.exports = { createBridge };
