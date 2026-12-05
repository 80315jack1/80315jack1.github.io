import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeDiaryJSON} from '../src/diary-import.mjs';
import {visibleMessages,validateGPTExport} from '../src/gpt-import.mjs';
const text='這是測試用的長原文，用來確認部分摘錄與完整對話重疊時不會覆蓋，也不會被當成同一份資料而刪除。';
const partial=()=>({project:'測試',complete:false,note:'部分原文',conversations:[{title:'測試日記',diary_date:'2026-11-30',conversation_id:null,complete:false,messages:[{role:'user',content:text,timestamp:null}]}]});
const full=()=>({id:'official',title:'測試日記',current_node:'node',mapping:{node:{id:'node',parent:null,message:{id:'real-message',author:{role:'user'},content:{content_type:'text',parts:[text]}}}}});
test('content-addressed local IDs survive key reordering and repeat imports without mutating original IDs or messages',async()=>{
 const input=partial(),before=JSON.stringify(input);
 const one=await mergeDiaryJSON({},input);
 const two=await mergeDiaryJSON(one,JSON.parse(JSON.stringify(input)));
 assert.equal(two.archive.length,1);assert.match(two.archive[0].local_id,/^excerpt-[a-f0-9]{64}$/);
 assert.equal(two.archive[0].conversation_id,null);assert.equal(JSON.stringify(input),before);
 assert.deepEqual(two.archive[0].messages,input.conversations[0].messages);
 assert.equal(visibleMessages(two.archive[0])[0].time,null);
 assert.equal(visibleMessages(two.archive[0])[0].id,null);
 validateGPTExport(two.archive);
});
test('potential matches remain separate and flagged in both import orders',async()=>{
 for(const reverse of [false,true]){
  const first=await mergeDiaryJSON({},reverse?partial():[full()]);
  const both=await mergeDiaryJSON(first,reverse?[full()]:partial());
  assert.equal(both.archive.length,2);
  assert.ok(both.archive.every(c=>c.possible_matches.length===1));
  assert.ok(both.archive.every(c=>c.possible_matches[0].status==='pending_confirmation'));
  assert.ok(both.archive.find(c=>c.id==='official').mapping);
 }
});
test('changed excerpt is preserved as a distinct local record, while official invalid branch still fails',async()=>{
 const one=await mergeDiaryJSON({},partial());const changed=partial();changed.conversations[0].messages[0].content+='補充原文';
 assert.equal((await mergeDiaryJSON(one,changed)).archive.length,2);
 const bad=full();bad.current_node='missing';await assert.rejects(mergeDiaryJSON({},[bad]));
});
