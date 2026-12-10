const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createBridge } = require('../helper/server.cjs');
const vm = require('node:vm');
const http = require('node:http');
function fetch(url, options = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(url, options, res => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => resolve({ status: res.statusCode, json: async () => JSON.parse(body) }));
    });
    req.on('error', reject);
    req.end(options.body);
  });
}
const fs = require('node:fs');
test('real loopback bridge rejects unauthorized, foreign-origin, invalid-time and replayed segments', async () => {
  const { server, token, sessionId, createdAt } = createBridge();
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  try {
    const base = 'http://127.0.0.1:' + server.address().port;
    const request = (route, options = {}) => fetch(base + route, { ...options, headers: { Host: 'localhost:4318', Authorization: 'Bearer ' + token, ...options.headers } });
    assert.equal((await request('/pair')).status, 403);
    assert.equal((await request('/control/stop', {method:'POST',headers:{Authorization:'Bearer invalid'}})).status,401);
    const initialControl = await (await request('/control')).json();
    assert.equal((await request('/control/stop',{method:'POST'})).status,202);
    const nextControl = await (await request('/control')).json();
    assert.equal(nextControl.stopSequence,initialControl.stopSequence+1);
    assert.ok(nextControl.stopRequestedAt > 0);
    assert.equal((await request('/events', { headers: { Authorization: 'Bearer invalid' } })).status, 401);
    assert.equal((await request('/events', { headers: { Origin: 'https://evil.example' } })).status, 403);
    const fakeKey = 'sk-test-fixture-not-a-real-key';
    const keyRequest = (body, origin = 'http://localhost:4318') => request('/ai-key', { method: 'POST', headers: { Origin: origin, 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    assert.equal((await keyRequest({key:fakeKey}, 'null')).status, 403);
    assert.equal((await keyRequest({key:'not-an-openai-key'})).status, 400);
    const saved = await (await keyRequest({key:fakeKey})).json();
    assert.deepEqual(saved, {configured:true,verified:false});
    assert.equal(JSON.stringify(saved).includes(fakeKey), false);
    assert.deepEqual(await (await request('/ai-status')).json(), {configured:true,verified:false});
    await keyRequest({clear:true});
    assert.deepEqual(await (await request('/ai-status')).json(), {configured:false,verified:false});
    const segment = { sessionId, id: 'test-segment', text: 'Synthetic test fixture, not recorded speech.', startedAt: createdAt, endedAt: Date.now() };
    const send = value => request('/segments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) });
    assert.equal((await send({ ...segment, startedAt: createdAt - 1 })).status, 400);
    assert.equal((await send({ ...segment, endedAt: Date.now() + 10000 })).status, 400);
    assert.equal((await send(segment)).status, 201);
    assert.equal((await (await send(segment)).json()).duplicate, true);
    const batch = await (await request('/events?after=0')).json();
    assert.equal(batch.events.length, 1); assert.equal(batch.events[0].seq, 1); assert.equal(batch.sessionId, sessionId);
    assert.equal((await (await request('/events?after=1')).json()).events.length, 0);
    assert.equal((await request('/events?after=99')).status, 400);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
test('speech matching rejects changes during an utterance and never takes a later selection', () => {
  const ui = fs.readFileSync('ui.html', 'utf8');
  const fn = ui.slice(ui.indexOf('function matchedSnapshot'), ui.indexOf('function showSegment'));
  const make = (time, id) => ({ timestamp: new Date(time).toISOString(), pageId: 'page', nodes: [{ id }] });
  const context = { selectionHistory: [make(1000, 'A'), make(2000, 'B')] };
  vm.createContext(context); vm.runInContext(fn, context);
  assert.equal(vm.runInContext('matchedSnapshot({startedAt:1200, endedAt:1800}).nodes[0].id', context), 'A');
  assert.equal(vm.runInContext('matchedSnapshot({startedAt:1200, endedAt:2200})', context), null);
  assert.equal(vm.runInContext('matchedSnapshot({startedAt:500, endedAt:800})', context), null);
  assert.equal(vm.runInContext('matchedSnapshot({startedAt:2200, endedAt:2500}).nodes[0].id', context), 'B');
});

test('capture indicator validates status, rejects replays, expires active leases and isolates helper tabs', async () => {
  let now = Date.now();
  const {server,token} = createBridge({clock:() => now});
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  try {
    const base = 'http://127.0.0.1:' + server.address().port;
    const request = (route,options={}) => fetch(base+route,{...options,headers:{Host:'localhost:4318',Authorization:'Bearer '+token,...options.headers}});
    const set = (state,sequence,clientId='fixture-a',origin='http://localhost:4318') => request('/capture',{method:'POST',headers:{Origin:origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json'},body:JSON.stringify({state,sequence,clientId})});
    const state = async () => (await (await request('/events')).json()).capture.state;
    assert.equal(await state(),'stopped');
    assert.equal((await set('listening',1,'fixture-a','null')).status,403);
    assert.equal((await set('invented',1)).status,400);
    assert.equal((await set('listening',1)).status,200);
    assert.equal(await state(),'listening');
    assert.equal((await set('stopped',1)).status,409);
    await set('stopped',1,'fixture-b');
    assert.equal(await state(),'listening');
    now += 8001;
    assert.notEqual(await state(),'listening');
    await set('listening',2);
    assert.equal(await state(),'listening');
    await set('stopped',3);
    now += 8001;
    assert.equal(await state(),'stopped');
  } finally { await new Promise(resolve => server.close(resolve)); }
});
