const { test } = require('node:test');
const assert = require('node:assert/strict');
const { cleanup, validateCleanup } = require('../helper/ai.cjs');
test('AI numeric guard and ambiguity preserve original verbatim', () => {
  const original = '음… 20% 정도 키우면 좋겠어요.';
  assert.equal(validateCleanup({text:'50% 키우세요.',needsClarification:false,reason:'edited'}, original).text, original);
  assert.equal(validateCleanup({text:'invented',needsClarification:true,reason:'Which element?'},original).text, original);
  assert.throws(() => validateCleanup({text:'',needsClarification:false,reason:''},original));
});
test('AI request sends transcript only, disables storage, and never provides tools or targets', async () => {
  let calls = 0;
  const result = await cleanup({key:'sk-fixture',original:'음… 조금 키우면 좋겠어요.',fetchImpl:async (url, options) => {
    calls++;
    assert.equal(url,'https://api.openai.com/v1/responses');
    const body = JSON.parse(options.body);
    assert.equal(body.store,false); assert.equal(body.tools,undefined);
    assert.deepEqual(JSON.parse(body.input),{transcript:'음… 조금 키우면 좋겠어요.'});
    assert.equal(body.text.format.strict,true);
    return {ok:true,json:async()=>({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify({text:'조금 키우면 좋겠어요.',needsClarification:false,reason:'Removed filler only.'})}]}]})};
  }});
  assert.equal(calls,1); assert.equal(result.text,'조금 키우면 좋겠어요.');
});
test('provider errors do not leak echoed credentials or retry', async () => {
  let calls = 0;
  await assert.rejects(cleanup({key:'sk-fixture-secret',original:'test',fetchImpl:async()=>{
    calls++; return {ok:false,status:401,text:async()=> 'sk-fixture-secret'};
  }}), error => error.message.includes('401') && !error.message.includes('sk-fixture-secret'));
  assert.equal(calls,1);
});
test('incomplete AI output never becomes a suggestion', async () => {
  await assert.rejects(cleanup({key:'sk-fixture',original:'test',fetchImpl:async()=>({ok:true,json:async()=>({status:'incomplete',output:[]})})}), /incomplete/);
});
