export const conversationId=c=>c.source_type==='partial_excerpt'?c.local_id:c.conversation_id||c.id;
export function activeNodes(c){
 const mapping=c.mapping;let cursor=c.current_node;const seen=new Set(),nodes=[];
 if(!mapping||typeof mapping!=='object'||Array.isArray(mapping)||typeof cursor!=='string'||!Object.hasOwn(mapping,cursor))throw Error('對話缺少有效 current_node，無法判定目前分支');
 while(cursor!=null){if(typeof cursor!=='string'||seen.has(cursor)||!Object.hasOwn(mapping,cursor))throw Error('對話分支有循環或缺少父節點');seen.add(cursor);const node=mapping[cursor];if(!node||typeof node!=='object')throw Error('對話節點格式錯誤');nodes.push(node);cursor=node.parent;}
 return nodes.reverse();
}
export function validateGPTExport(rows){
 if(!Array.isArray(rows)||!rows.length)throw Error('GPT 對話檔應為非空對話陣列');
 const ids=new Set();for(const c of rows){const id=c&&conversationId(c);if(typeof id!=='string'||!id||ids.has(id))throw Error('對話 ID 缺少或重複');ids.add(id);if(c.source_type==='partial_excerpt'){if(!/^excerpt-[a-f0-9]{64}$/.test(id)||c.completeness!=='partial'||!Array.isArray(c.messages)||!c.messages.length||c.messages.some(m=>!m||typeof m.role!=='string'||m.content==null))throw Error('部分摘錄格式無效');}else activeNodes(c);}return rows;
}
export function visibleMessages(c){if(c.source_type==='partial_excerpt')return c.messages.map((m,i)=>({id:m.id??m.message_id??null,local_id:c.local_id+':'+i,role:m.role,time:m.timestamp??m.create_time??null,text:typeof m.content==='string'?m.content:JSON.stringify(m.content),contentType:'excerpt',hasNonText:typeof m.content!=='string'}));return activeNodes(c).flatMap(node=>{
 const m=node.message,meta=m?.metadata||{},content=m?.content||{};
 if(!m||!['user','assistant'].includes(m.author?.role)||meta.is_visually_hidden_from_conversation||['analysis','commentary','justify','confidence'].includes(m.channel??meta.channel)||['thoughts','reasoning_recap','reasoning','tool_result'].includes(content.content_type))return [];
 const parts=Array.isArray(content.parts)?content.parts:[];let text=parts.map(p=>typeof p==='string'?p:typeof p?.text==='string'?p.text:null).filter(t=>t!==null).join('\n');if(!text&&typeof content.text==='string')text=content.text;
 return [{id:m.id||node.id,role:m.author.role,time:m.create_time,text,contentType:content.content_type,hasNonText:parts.some(p=>typeof p!=='string'&&typeof p?.text!=='string')}];
 });}
export function mergeGPTExport(dataset,rows){validateGPTExport(rows);const all=new Map((dataset.archive||[]).map(c=>[conversationId(c),c]));for(const c of rows)all.set(conversationId(c),c);return {...dataset,format:'personal-brain-data',schemaVersion:1,archive:[...all.values()]};}
