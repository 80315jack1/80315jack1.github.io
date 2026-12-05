import {parseTopics,storageKey} from './recollection-import.mjs';
export function receiveCodexResult(event,opener,nonce,current,storage){
 if(!opener||!/^[a-f0-9]{48}$/.test(nonce||'')||event.source!==opener||event.origin!=='null'||event.data?.type!=='personal-brain-codex-result'||event.data.nonce!==nonce)return null;
 const raw=event.data.payload;
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>2*1024*1024)throw Error('整理結果超過大小限制或格式錯誤');
 const incoming=parseTopics(raw);
 const topics=[...new Map([...current,...incoming].map(t=>[t.id,t])).values()];
 const saved=JSON.stringify({format:'personal-brain-recollections',version:1,topics});
 parseTopics(saved);
 const previous=storage.getItem(storageKey);
 if(previous)storage.setItem(storageKey+'-before-codex',previous);
 storage.setItem(storageKey,saved);
 return topics;
}
