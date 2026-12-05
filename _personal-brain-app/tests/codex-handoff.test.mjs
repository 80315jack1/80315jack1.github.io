import test from 'node:test';
import assert from 'node:assert/strict';
import {receiveCodexResult} from '../src/codex-handoff.mjs';
import {storageKey} from '../src/recollection-import.mjs';
const topic={id:'test',kind:'議題聚合',title:'測試',description:'描述',model:'暫時理解',open:'資料不足',events:[{date:'2026-11-30',title:'測試事件'}]};
const nonce='a'.repeat(48),opener={};
function fixture(){const values=new Map([[storageKey,JSON.stringify({format:'personal-brain-recollections',version:1,topics:[{...topic,title:'舊版'}]})],['personal-brain-topic-marks-v1','{"test":{"completed":true}}']]);const storage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};return {values,storage,event:{source:opener,origin:'null',data:{type:'personal-brain-codex-result',nonce,payload:JSON.stringify({format:'personal-brain-recollections',version:1,topics:[topic]})}}};}
test('accepts only exact opener, local-file origin and matching nonce',()=>{for(const patch of [{source:{}},{origin:'https://other.example'},{data:{type:'personal-brain-codex-result',nonce:'wrong'}}]){const f=fixture(),before=[...f.values];assert.equal(receiveCodexResult({...f.event,...patch},opener,nonce,[],f.storage),null);assert.deepEqual([...f.values],before);}});
test('replaces matching result without duplicates, backs up prior results and leaves user marks intact',()=>{const f=fixture(),old=f.storage.getItem(storageKey);const out=receiveCodexResult(f.event,opener,nonce,[{...topic,title:'舊版'}],f.storage);assert.equal(out.length,1);assert.equal(out[0].title,'測試');assert.equal(f.storage.getItem(storageKey+'-before-codex'),old);assert.equal(f.storage.getItem('personal-brain-topic-marks-v1'),'{"test":{"completed":true}}');});
test('invalid result cannot overwrite saved results',()=>{const f=fixture(),before=[...f.values];f.event.data.payload='{"format":"invalid"}';assert.throws(()=>receiveCodexResult(f.event,opener,nonce,[],f.storage));assert.deepEqual([...f.values],before);});
