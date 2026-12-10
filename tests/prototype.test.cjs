const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ui = fs.readFileSync('ui.html', 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const tick = () => new Promise(resolve => setImmediate(resolve));
function harness(overrides = {}) {
  const elements = {};
  const messages = [];
  const parent = { postMessage: message => messages.push(message.pluginMessage) };
  const document = { getElementById: id => elements[id] ||= { value: '', textContent: '', disabled: false, setAttribute(name,value) { this[name] = value; } } };
  for (const match of fs.readFileSync('ui.html', 'utf8').matchAll(/id="([^"]+)"/g)) document.getElementById(match[1]);
  const window = { addEventListener() {}, isSecureContext: true };
  const context = { document, window, navigator: {}, parent, setTimeout, clearTimeout, AbortController, ...overrides };
  vm.runInNewContext(ui, context);
  const deliver = message => context.window.onmessage({ source: null, data: { pluginMessage: { session: messages[0].session, ...message } } });
  deliver({ type: 'selection', sequence: 1, reason: 'ready-ack', snapshot: { timestamp: new Date().toISOString(), nodes: [] } });
  return { elements, messages, deliver, context };
}
const snapshot = { timestamp: '2026-12-09T00:00:00Z', nodes: [{ id: '1:2', name: 'Target', type: 'FRAME', commentAnchor: { node_id: '1:2', node_offset: { x: 50, y: 25 } } }] };
function prepare(h) {
  h.elements['file-key'].value = 'file123';
  h.elements.token.value = 'test-only-token';
  h.elements.comment.value = 'Test comment';
  h.elements.post.onclick();
}
test('controller publishes initial, changed, and freshly captured selections without closing', () => {
  const callbacks = {}, output = [];
  const frame = { id: '1:1', type: 'FRAME', absoluteTransform: [[1,0,0],[0,1,0]], parent: null };
  const figma = { showUI() {}, on: (name, fn) => callbacks[name] = fn, ui: { postMessage: msg => output.push(msg) }, currentPage: { id: '0:1', selection: [] } };
  vm.runInNewContext(fs.readFileSync('code.js', 'utf8'), { figma, __html__: '' });
  figma.ui.onmessage({ type: 'ready' });
  assert.equal(output[0].snapshot.nodes.length, 0);
  figma.currentPage.selection = [{ name: 'Rectangle', id: '1:2', type: 'RECTANGLE', width: 100, height: 50, parent: frame, absoluteTransform: [[1,0,10],[0,1,20]], absoluteBoundingBox: { x: 10, y: 20, width: 100, height: 50 } }];
  callbacks.selectionchange();
  assert.equal(output[1].snapshot.nodes[0].boundingBox.x, 10);
  figma.ui.onmessage({ type: 'capture-comment-target', requestId: 7 });
  assert.equal(output[2].requestId, 7);
  assert.equal(output[2].snapshot.nodes[0].commentAnchor.node_offset.x, 60);
});
test('absent browser APIs report absence', () => {
  const h = harness(); h.elements.mic.onclick();
  assert.match(h.elements['audio-status'].textContent, /getUserMedia: unavailable/);
  assert.match(h.elements['audio-status'].textContent, /SpeechRecognition.*unavailable/);
});
test('microphone rejection preserves exact error and releases button', async () => {
  const h = harness({ navigator: { mediaDevices: { getUserMedia: () => Promise.reject({ name: 'NotAllowedError', message: 'Blocked by host policy' }) } } });
  h.elements.mic.onclick(); await tick();
  assert.match(h.elements['audio-status'].textContent, /NotAllowedError/);
  assert.match(h.elements['audio-status'].textContent, /Blocked by host policy/);
  assert.equal(h.elements.mic.disabled, false);
});
test('late microphone permission after Stop still stops tracks', async () => {
  let resolve, stopped = 0;
  const h = harness({ navigator: { mediaDevices: { getUserMedia: () => new Promise(r => resolve = r) } } });
  h.elements.mic.onclick(); h.elements.stop.onclick();
  resolve({ getTracks: () => [{ stop: () => stopped++ }] }); await tick();
  assert.equal(stopped, 1); assert.equal(h.elements.mic.disabled, false);
});
test('comment uses official endpoint and selected node; credentials never enter messages/status', async () => {
  let request;
  const h = harness({ fetch: async (url, options) => {
    request = { url, options };
    return { ok: true, status: 200, statusText: 'OK', headers: { get: () => null }, text: async () => JSON.stringify({ id: 'comment123', client_meta: snapshot.nodes[0].commentAnchor }) };
  } });
  prepare(h); h.deliver({ type: 'comment-target', requestId: 1, snapshot }); await tick();
  assert.equal(request.url, 'https://api.figma.com/v1/files/file123/comments');
  assert.equal(request.options.headers['X-Figma-Token'], 'test-only-token');
  assert.deepEqual(JSON.parse(request.options.body).client_meta, snapshot.nodes[0].commentAnchor);
  assert.match(h.elements['comment-status'].textContent, /Created real comment comment123/);
  assert.doesNotMatch(JSON.stringify(h.messages) + h.elements['comment-status'].textContent, /test-only-token/);
});
test('empty or multiple selection prevents REST write', async () => {
  let calls = 0;
  const h = harness({ fetch: () => calls++ });
  for (const nodes of [[], [...snapshot.nodes, ...snapshot.nodes]]) {
    prepare(h); h.deliver({ type: 'comment-target', requestId: h.messages.at(-1).requestId, snapshot: { nodes } }); await tick();
    assert.match(h.elements['comment-status'].textContent, /Select exactly one/);
  }
  assert.equal(calls, 0);
});
test('HTTP failures show raw error with token redacted and no retry', async () => {
  let calls = 0;
  const h = harness({ fetch: async (url, options) => {
    if (options.method === 'POST') calls++;   // the pre-post GET of existing pins is not a retry
    return { ok: false, status: 403, statusText: 'Forbidden', headers: { get: () => null }, text: async () => 'denied test-only-token' };
  } });
  prepare(h); h.deliver({ type: 'comment-target', requestId: 1, snapshot }); await tick(); await tick();
  assert.equal(calls, 1);
  assert.match(h.elements['comment-status'].textContent, /HTTP 403/);
  assert.doesNotMatch(h.elements['comment-status'].textContent, /test-only-token/);
});
test('speech results display live and host error codes survive', () => {
  let active;
  class Recognition {
    constructor() { active = this; }
    start() { this.onstart(); }
    abort() { this.onend(); }
  }
  const h = harness({ window: { SpeechRecognition: Recognition, addEventListener() {} } });
  h.elements.mic.onclick();
  active.onresult({ results: [[{ transcript: 'Move the button' }], [{ transcript: 'to the left' }]] });
  assert.equal(h.elements.transcript.value, 'Move the button to the left');
  active.onerror({ error: 'service-not-allowed', message: 'Host blocked service' });
  assert.match(h.elements['audio-status'].textContent, /service-not-allowed/);
  h.elements.stop.onclick();
  assert.equal(h.elements.mic.disabled, false);
});
test('transport failures report unknown outcome and do not retry', async () => {
  let calls = 0;
  const h = harness({ fetch: async (url, options) => { if (options.method === 'POST') calls++; throw new TypeError('Failed to fetch'); } });
  prepare(h); h.deliver({ type: 'comment-target', requestId: 1, snapshot }); await tick(); await tick();
  assert.equal(calls, 1);
  assert.match(h.elements['comment-status'].textContent, /Outcome unknown/);
  assert.equal(h.elements.post.disabled, false);
});

test('null-source host message is accepted only for the matching UI session', () => {
  const h = harness();
  h.deliver({ type: 'selection', session: 'wrong-session', snapshot });
  assert.doesNotMatch(h.elements.selection.textContent, /Target/);
  h.deliver({ type: 'selection', snapshot, sequence: 9, reason: 'selectionchange' });
  assert.match(h.elements.selection.textContent, /Target/);
});
test('unsupported anchor never sends a comment', async () => {
  let calls = 0;
  const h = harness({ fetch: () => calls++ });
  prepare(h); h.deliver({ type: 'comment-target', requestId: 1, snapshot: { ...snapshot, nodes: [{ ...snapshot.nodes[0], commentAnchor: null }] } });
  await tick(); assert.equal(calls, 0); assert.match(h.elements['comment-status'].textContent, /no usable containing frame/);
});
test('frame-relative anchor transforms a nested rotated layer correctly', () => {
  const messages = [];
  const frame = { id: '2:1', type: 'FRAME', parent: null, absoluteTransform: [[0,-1,100],[1,0,200]] };
  const node = { id: '2:2', name: 'Nested', type: 'RECTANGLE', parent: frame, width: 20, height: 10, absoluteTransform: [[0,-1,70],[1,0,220]], absoluteBoundingBox: null };
  const figma = { showUI() {}, on() {}, ui: { postMessage: m => messages.push(m) }, currentPage: { id: '0:1', selection: [node] } };
  vm.runInNewContext(fs.readFileSync('code.js', 'utf8'), { figma, __html__: '' });
  figma.ui.onmessage({ type: 'ready', session: 'test' });
  const anchor = messages[0].snapshot.nodes[0].commentAnchor;
  assert.equal(anchor.node_id, '2:1'); assert.equal(anchor.node_offset.x, 30); assert.equal(anchor.node_offset.y, 35);
});
test('helper scripts parse', () => {
  new vm.Script(fs.readFileSync('helper/index.html', 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1]);
});

function createSpokenDraft(h) {
  h.context.testSnapshot = snapshot;
  vm.runInContext(`selectionHistory.push(testSnapshot); segments.push({id:'speech-test', text:'음…  이 원이 조금 작은 것 같아요. 20% 정도 키우면 좋겠어요.', startedAt:Date.parse(testSnapshot.timestamp), endedAt:Date.parse(testSnapshot.timestamp)+100}); segmentIndex=0; reviewSegment(false);`, h.context);
}
test('spoken original is immutable, restore is exact, and edits preserve the original', () => {
  const h = harness(); createSpokenDraft(h);
  const original = h.elements['original-transcript'].value;
  assert.match(original, /음…  이/);
  assert.equal(h.elements.comment.value, original);
  h.elements.comment.value = '원을 50% 키우세요.'; h.elements.comment.oninput();
  assert.equal(h.elements['original-transcript'].value, original);
  h.elements['restore-original'].onclick();
  assert.equal(h.elements.comment.value, original);
});
test('spoken draft posts only on explicit Post and keeps target after canvas selection changes', async () => {
  const requests = [];
  const h = harness({ fetch: async (url, options) => {
    requests.push(JSON.parse(options.body));
    return { ok:true, status:200, statusText:'OK', headers:{get:()=>null}, text:async()=>JSON.stringify({id:'test-comment'}) };
  }});
  createSpokenDraft(h);
  h.elements['file-key'].value='file123'; h.elements.token.value='test-only-token';
  assert.equal(requests.length, 0);
  h.deliver({type:'selection', snapshot:{...snapshot,nodes:[{...snapshot.nodes[0],id:'different-layer',commentAnchor:{node_id:'different-frame',node_offset:{x:1,y:2}}}]}});
  h.elements.post.onclick(); await tick();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].client_meta.node_id, '1:2');
  assert.equal(requests[0].message, h.elements['original-transcript'].value);
});
test('AI preview requires explicit apply, keeps original, without automatic posting', async () => {
  const h = harness({ fetch:async()=>({ok:true,json:async()=>({text:'이 원이 조금 작은 것 같아요. 20% 정도 키우면 좋겠어요.',needsClarification:false,reason:'Removed filler.'})}) });
  createSpokenDraft(h); vm.runInContext("bridgeToken='fixture';",h.context);
  const original = h.elements.comment.value;
  await h.elements['ai-cleanup'].onclick();
  assert.equal(h.elements.comment.value,original);
  h.elements['apply-ai'].onclick();
  assert.notEqual(h.elements.comment.value,original);
  assert.equal(h.elements['original-transcript'].value,original);
});
test('late AI response cannot overwrite edits or a different draft', async () => {
  let resolve;
  const h = harness({ fetch:()=>new Promise(r=>resolve=r) });
  createSpokenDraft(h); vm.runInContext("bridgeToken='fixture';",h.context);
  const request = h.elements['ai-cleanup'].onclick();
  h.elements.comment.value='My manual wording'; h.elements.comment.oninput();
  resolve({ok:true,json:async()=>({text:'Late AI text',needsClarification:false,reason:'test'})});
  await request;
  assert.equal(h.elements.comment.value,'My manual wording');
  assert.equal(h.elements['ai-preview'].value,'');
  assert.equal(h.elements['apply-ai'].disabled,true);
});

test('compact toggle requests actual resize and preserves the reviewed draft', () => {
  const h = harness();
  h.elements.comment.value = 'Keep this draft';
  h.elements['collapse-plugin'].onclick();
  assert.equal(h.elements['full-view'].hidden,true);
  assert.equal(h.messages.at(-1).type,'set-compact');
  assert.equal(h.messages.at(-1).compact,true);
  h.elements['compact-review'].onclick();
  assert.equal(h.messages.at(-1).compact,false);
  assert.equal(h.elements.comment.value,'Keep this draft');
});
test('controller resizes only authenticated compact requests', () => {
  const sizes=[];
  const figma={showUI(){},on(){},currentPage:{id:'p',selection:[]},ui:{postMessage(){},resize:(w,h)=>sizes.push([w,h])}};
  vm.runInNewContext(fs.readFileSync('code.js','utf8'),{figma,__html__:''});
  figma.ui.onmessage({type:'ready',session:'fixture'});
  figma.ui.onmessage({type:'set-compact',session:'wrong',compact:true});
  assert.equal(sizes.length,0);
  figma.ui.onmessage({type:'set-compact',session:'fixture',compact:true});
  figma.ui.onmessage({type:'set-compact',session:'fixture',compact:false});
  assert.deepEqual(sizes,[[80,190],[480,760]]);
});

test('Figma start command does not claim listening before helper acknowledgement', async () => {
  const urls=[];
  const h=harness({fetch:async url=>{urls.push(url);return {ok:true};}});
  vm.runInContext("bridgeToken='fixture';updateCompact('stopped');",h.context);
  await h.elements['compact-stop'].onclick();
  assert.equal(urls[0],'http://localhost:4318/control/start');
  assert.equal(h.elements['compact-wave'].className,'compact-wave');
  assert.equal(h.elements['compact-stop'].disabled,true);
  vm.runInContext("updateCompact('listening');",h.context);
  assert.equal(h.elements['compact-wave'].className,'compact-wave live');
  assert.equal(h.elements['compact-stop'].disabled,false);
});

test('connection depth hides work actions until helper is linked and keeps settings separate', () => {
  const h=harness();
  assert.equal(h.elements['workspace-view'].hidden,true);
  assert.equal(h.elements['connection-view'].hidden,false);
  h.elements['settings-toggle'].onclick();
  assert.equal(h.elements['connection-view'].hidden,true);
  h.elements['settings-back'].onclick();
  vm.runInContext('setHelperLinked(true)',h.context);
  assert.equal(h.elements['connection-view'].hidden,true);
  assert.equal(h.elements['workspace-view'].hidden,false);
  vm.runInContext('setHelperLinked(false)',h.context);
  assert.equal(h.elements['workspace-view'].hidden,true);
});

test('notes escape speech, save reviewed targets, and batch excludes unreviewed notes', async()=>{
  const requests=[];
  const h=harness({fetch:async(url,options)=>{requests.push(JSON.parse(options.body));return {ok:true,status:200,statusText:'OK',headers:{get:()=>null},text:async()=>JSON.stringify({id:'fixture-comment'})};}});
  createSpokenDraft(h);
  h.elements.comment.value='<script>fixture</script>';
  h.elements['save-note'].onclick();
  assert.match(h.elements['notes-list'].innerHTML,/&lt;script&gt;/);
  vm.runInContext("segments.push({id:'unreviewed',text:'Do not post',startedAt:0,endedAt:0});",h.context);
  h.elements['file-key'].value='fixture';h.elements.token.value='fixture-token';
  await h.elements['post-all'].onclick();
  assert.equal(requests.length,1);
  assert.equal(requests[0].client_meta.node_id,'1:2');
  await h.elements['post-all'].onclick();
  assert.equal(requests.length,1);
});

test('empty notes show pending/live controls without pretending a start request is recording',()=>{
  const h=harness();
  vm.runInContext("bridgeToken='fixture';compactCommand='start';compactStopPending=true;updateCompact('stopped');",h.context);
  assert.equal(h.elements['empty-title'].textContent,'Starting microphone…');
  assert.equal(h.elements['notes-footer'].hidden,false);
  assert.equal(h.elements['notes-wave'].className,'compact-wave');
  assert.equal(h.elements['record-toggle'].hidden,true);
  vm.runInContext("updateCompact('listening');renderNotes();",h.context);
  assert.equal(h.elements['empty-title'].textContent,'Listening…');
  assert.equal(h.elements['notes-footer'].hidden,false);
  assert.equal(h.elements['notes-wave'].className,'compact-wave live');
  assert.equal(h.elements['post-all'].hidden,true);
  vm.runInContext("updateCompact('stopped');renderNotes();",h.context);
  assert.equal(h.elements['record-toggle'].hidden,false);
  assert.equal(h.elements['notes-footer'].hidden,true);
});

// notes-14 · inline review (option B)
function inlineHarness(responder) {
  const calls = [];
  const h = harness({ fetch: async (url, options) => { calls.push({ url, body: JSON.parse(options.body) }); return responder(url, options); } });
  h.context.testSnapshot = snapshot;
  vm.runInContext(`selectionHistory.push(testSnapshot); segments.push({id:'n1', text:'um I think this button should be bigger like 44 pixels', startedAt:Date.parse(testSnapshot.timestamp), endedAt:Date.parse(testSnapshot.timestamp)+100}); bridgeToken='fixture';`, h.context);
  return { h, calls };
}
const json = body => ({ ok: true, status: 200, statusText: 'OK', headers: { get: () => null }, json: async () => body, text: async () => JSON.stringify(body) });
test('inline review shows AI wording in the row, keeps the original, and posts only on Post', async () => {
  const { h, calls } = inlineHarness(url => url.endsWith('/cleanup')
    ? json({ text: 'Make this button about 44px tall.', needsClarification: false, reason: 'removed filler' })
    : json({ id: 'fixture-comment' }));
  vm.runInContext('openInline(0)', h.context);
  assert.match(h.elements['notes-list'].innerHTML, /Refining your wording/);
  assert.equal(h.elements['post-all'].hidden, true);
  await tick(); await tick();
  const html = h.elements['notes-list'].innerHTML;
  assert.match(html, /Suggested wording/);
  assert.match(html, /Make this button about 44px tall\./);
  assert.match(html, /um I think this button/);              // original still present (folded)
  assert.equal(calls.filter(c => c.url.includes('api.figma.com')).length, 0);
  h.elements['file-key'].value = 'fixture'; h.elements.token.value = 'fixture-token';
  vm.runInContext("inlineAction('post')", h.context);
  await tick(); await tick();
  const posts = calls.filter(c => c.url.includes('api.figma.com'));
  assert.equal(posts.length, 1);
  assert.equal(posts[0].body.message, 'Make this button about 44px tall.');
  assert.equal(posts[0].body.client_meta.node_id, '1:2');
});
test('AI failure falls back to the original wording and nothing is posted automatically', async () => {
  const { h, calls } = inlineHarness(url => url.endsWith('/cleanup') ? { ok: false, status: 500, json: async () => ({ error: 'no key' }) } : json({ id: 'c' }));
  vm.runInContext('openInline(0)', h.context);
  await tick(); await tick();
  assert.match(h.elements['notes-list'].innerHTML, /Couldn’t refine this one/);
  vm.runInContext('closeInline()', h.context);
  assert.equal(vm.runInContext("readyForPostAll()[0].text", h.context), 'um I think this button should be bigger like 44 pixels');
  assert.equal(calls.filter(c => c.url.includes('api.figma.com')).length, 0);
});

// notes-15 · select, delete, and Post all visibility
test('mic-state refresh does not show Post all when no note is ready', async () => {
  const h = harness();
  vm.runInContext("segments.push({id:'u',text:'unclear',startedAt:0,endedAt:0}); renderNotes(); updateCompact('listening');", h.context);
  await new Promise(r => setTimeout(r, 5));
  assert.equal(h.elements['post-all'].hidden, true);
});
test('select mode deletes notes from the list with undo, and posts only selected reviewed notes', async () => {
  const { h, calls } = inlineHarness(url => url.endsWith('/cleanup') ? json({ text: 'Clean.', needsClarification: false, reason: '' }) : json({ id: 'c' }));
  vm.runInContext("segments.push({id:'n2',text:'second note',startedAt:0,endedAt:0}); renderNotes();", h.context);
  vm.runInContext('openInline(0)', h.context); await tick(); await tick();
  vm.runInContext("setSelectMode(true)", h.context);                 // closing the row keeps it reviewed
  assert.equal(h.elements['notes-select'].textContent, 'Cancel');
  vm.runInContext("selectedIds.add('n2'); renderNotes();", h.context);
  assert.equal(h.elements['post-all'].hidden, true);                  // n2 is not reviewed
  assert.equal(h.elements['notes-delete'].hidden, false);
  h.elements['notes-delete'].onclick();
  assert.equal(vm.runInContext('visibleNoteCount()', h.context), 1);
  assert.equal(h.elements['notes-toast-undo'].hidden, false);
  h.elements['notes-toast-undo'].onclick();
  assert.equal(vm.runInContext('visibleNoteCount()', h.context), 2);
  vm.runInContext("setSelectMode(true); selectedIds.add('n1'); selectedIds.add('n2'); renderNotes();", h.context);
  assert.equal(h.elements['post-all'].textContent, 'Post (1)');
  h.elements['file-key'].value = 'fixture'; h.elements.token.value = 'fixture-token';
  await h.elements['post-all'].onclick(); await tick();
  const posts = calls.filter(c => c.url.includes('api.figma.com'));
  assert.equal(posts.length, 1);
  assert.equal(posts[0].body.message, 'Clean.');
});

// notes-16 · select all
test('select all toggles every visible note and back', () => {
  const { h } = inlineHarness(() => json({}));
  vm.runInContext("segments.push({id:'n2',text:'two',startedAt:0,endedAt:0},{id:'n3',text:'three',startedAt:0,endedAt:0}); renderNotes(); setSelectMode(true);", h.context);
  assert.equal(h.elements['notes-select-all'].hidden, false);
  h.elements['notes-select-all'].onclick();
  assert.equal(vm.runInContext('selectedIds.size', h.context), 3);
  assert.equal(h.elements['notes-select-all'].textContent, 'Deselect all');
  assert.equal(h.elements['notes-delete'].textContent, 'Delete (3)');
  h.elements['notes-select-all'].onclick();
  assert.equal(vm.runInContext('selectedIds.size', h.context), 0);
  vm.runInContext('setSelectMode(false)', h.context);
  assert.equal(h.elements['notes-select-all'].hidden, true);
});

// notes-17 · row Post, Post all for targeted notes, show on canvas
test('row Post sends exactly the shown text to the frozen target; Post all skips notes without a target', async () => {
  const { h, calls } = inlineHarness(() => json({ id: 'c' }));
  vm.runInContext("segments.push({id:'u',text:'no target',startedAt:0,endedAt:0}); renderNotes();", h.context);
  assert.match(h.elements['notes-list'].innerHTML, /Review<\/button><button class="note-action" data-act="0"/);
  assert.equal(h.elements['post-all'].textContent, 'Post all (1)');
  assert.equal(h.elements['post-all'].hidden, false);
  h.elements['file-key'].value = 'fixture'; h.elements.token.value = 'fixture-token';
  await vm.runInContext('postRow(0)', h.context); await tick();
  const posts = calls.filter(c => c.url.includes('api.figma.com'));
  assert.equal(posts.length, 1);
  assert.equal(posts[0].body.message, 'um I think this button should be bigger like 44 pixels');
  assert.equal(posts[0].body.client_meta.node_id, '1:2');
  assert.equal(vm.runInContext('readyForPostAll().length', h.context), 0);
});
test('Show on canvas brings the containing frame into view and selects it', async () => {
  const { h } = inlineHarness(() => json({}));
  vm.runInContext('renderNotes()', h.context);
  assert.match(h.elements['notes-list'].innerHTML, /data-focus="1:2"/);
  const callbacks = {}, output = [], viewed = [];
  const frame = { id: '1:2', type: 'FRAME', name: 'Frame 4', parent: { type: 'PAGE', id: '0:1' } };
  const figma = { showUI() {}, on: (n, f) => callbacks[n] = f, ui: { postMessage: m => output.push(m) }, currentPage: { id: '0:1', selection: ['kept'] },
    getNodeByIdAsync: async id => id === '1:2' ? frame : null, setCurrentPageAsync: async () => {}, viewport: { scrollAndZoomIntoView: nodes => viewed.push(nodes[0].id) } };
  vm.runInNewContext(fs.readFileSync('code.js', 'utf8'), { figma, __html__: '' });
  figma.ui.onmessage({ type: 'ready', session: 's' });
  figma.ui.onmessage({ type: 'focus-node', session: 's', nodeId: '1:2' }); await tick(); await tick();
  assert.deepEqual(viewed, ['1:2']);
  assert.equal(figma.currentPage.selection.map(n => n.id).join(','), '1:2');
  assert.equal(output.at(-1).ok, true);
  figma.ui.onmessage({ type: 'focus-node', session: 'other', nodeId: '1:2' }); await tick();
  assert.equal(viewed.length, 1);                                    // other sessions are ignored
  figma.ui.onmessage({ type: 'focus-node', session: 's', nodeId: '9:9' }); await tick(); await tick();
  assert.equal(output.at(-1).ok, false);
});

// notes-19 · fold notes that need a layer
test('title counts ready notes; notes without a target are summarised under it and shown on demand', () => {
  const { h } = inlineHarness(() => json({}));
  vm.runInContext("segments.push({id:'u1',text:'unclear one',startedAt:0,endedAt:0},{id:'u2',text:'unclear two',startedAt:0,endedAt:0}); renderNotes();", h.context);
  assert.equal(h.elements['notes-title'].textContent, '1 ready');
  assert.equal(h.elements['notes-sub'].hidden, false);
  assert.equal(h.elements['notes-sub-text'].textContent, '+ 2 need a layer');
  assert.match(h.elements['notes-list'].innerHTML, /um I think this button/);
  assert.doesNotMatch(h.elements['notes-list'].innerHTML, /unclear one/);
  h.elements['notes-sub-toggle'].onclick();
  assert.match(h.elements['notes-list'].innerHTML, /unclear one/);
  assert.equal(h.elements['notes-sub-toggle'].textContent, 'Hide');
  vm.runInContext('unclearOpen = false; setSelectMode(true);', h.context);
  assert.match(h.elements['notes-list'].innerHTML, /unclear two/);       // select mode lists every note
  assert.equal(h.elements['notes-title'].textContent, '0 selected');
  assert.equal(h.elements['notes-sub'].hidden, true);
});

// notes-22 · comment pins step aside instead of stacking
test('second comment on the same spot steps sideways; existing file pins are avoided too', async () => {
  const posts = [];
  const existing = { comments: [{ client_meta: { node_id: '1:2', node_offset: { x: 50, y: 25 } } }] };
  const h = harness({ fetch: async (url, options) => {
    if (options.method === 'GET') return { ok: true, status: 200, headers: { get: () => null }, text: async () => JSON.stringify(existing) };
    posts.push(JSON.parse(options.body));
    return { ok: true, status: 200, statusText: 'OK', headers: { get: () => null }, text: async () => JSON.stringify({ id: 'c' + posts.length }) };
  } });
  const job = { fileKey: 'f', token: 't', message: 'm' };
  await vm.runInContext('postComment', h.context)(snapshot, { ...job });
  await vm.runInContext('postComment', h.context)(snapshot, { ...job });
  assert.equal(posts[0].client_meta.node_offset.x, 86);    // centre (50) taken by an existing pin → +36
  assert.equal(posts[1].client_meta.node_offset.x, 14);    // next free spot → −36
  assert.equal(posts[1].client_meta.node_offset.y, 25);
  assert.equal(posts[1].client_meta.node_id, '1:2');
});
test('if reading existing comments fails, the comment still posts at the centre', async () => {
  const posts = [];
  const h = harness({ fetch: async (url, options) => {
    if (options.method === 'GET') throw new TypeError('Failed to fetch');
    posts.push(JSON.parse(options.body));
    return { ok: true, status: 200, statusText: 'OK', headers: { get: () => null }, text: async () => JSON.stringify({ id: 'c' }) };
  } });
  await vm.runInContext('postComment', h.context)(snapshot, { fileKey: 'f', token: 't', message: 'm' });
  assert.equal(posts.length, 1);
  assert.equal(posts[0].client_meta.node_offset.x, 50);
});

// notes-23 · first run and all-caught-up states
test('first run shows one sentence and Start recording; no "0 ready" header or footer', () => {
  const h = harness();
  vm.runInContext("renderNotes();", h.context);
  assert.equal(h.elements['empty-title'].textContent, 'Ready when you are.');
  assert.equal(h.elements['record-toggle'].hidden, false);
  assert.equal(h.elements['notes-footer'].hidden, true);
  assert.equal(h.elements['notes-done'].hidden, true);
});
test('all posted: minimal All caught up when idle, Listening when still recording', async () => {
  const { h } = inlineHarness(() => json({ id: 'c' }));
  h.elements['file-key'].value = 'f'; h.elements.token.value = 't';
  vm.runInContext("renderNotes();", h.context);
  await vm.runInContext('postRow(0)', h.context); await tick();
  assert.equal(h.elements['notes-done'].hidden, false);
  assert.equal(h.elements['notes-empty'].hidden, true);
  vm.runInContext("updateCompact('listening'); renderNotes();", h.context);
  assert.equal(h.elements['notes-done'].hidden, true);
  assert.equal(h.elements['notes-empty'].hidden, false);
  assert.equal(h.elements['empty-title'].textContent, 'Listening…');
});

test('frame groups use frozen frame IDs, separate same names, and retain note action indexes', () => {
  const h = harness();
  vm.runInContext(`
    for (let i = 0; i < 3; i++) {
      const s = {id:'group-'+i, text:'Feedback '+i, startedAt:0, endedAt:0};
      segments.push(s);
      noteDrafts.set(s.id, {text:s.text, snapshot:{pageId:'0:1', nodes:[{
        id:'2:'+i, name:'Layer '+i, frameName:'Same <frame>',
        commentAnchor:{node_id:i === 2 ? '1:9' : '1:8', node_offset:{x:0,y:0}}
      }]}});
    }
    renderNotes();
  `, h.context);
  const html = h.elements['notes-list'].innerHTML;
  assert.equal((html.match(/class="note-group"/g) || []).length, 2);
  assert.match(html, /2 notes/);
  assert.match(html, /1 note/);
  assert.match(html, /Same &lt;frame&gt;/);
  assert.match(html, /data-focus="1:8"/);
  assert.match(html, /data-focus="1:9"/);
  for (let i=0;i<3;i++) assert.match(html, new RegExp('data-act="'+i+'"'));
});
