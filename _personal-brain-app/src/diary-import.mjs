import {conversationId,visibleMessages,validateGPTExport} from './gpt-import.mjs';
const stable=v=>Array.isArray(v)?'['+v.map(stable).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}':JSON.stringify(v);
async function hash(value){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(stable(value))))].map(n=>n.toString(16).padStart(2,'0')).join('');}
export async function mergeDiaryJSON(dataset,input){
 const rows=Array.isArray(input)?input:input?.conversations;
 if(!Array.isArray(rows)||!rows.length)throw Error('找不到對話或日記摘錄。');
 const official=rows.filter(c=>c?.mapping!==undefined);
 if(official.length)validateGPTExport(official);
 const normalized=[];
 for(const row of rows){
  if(row?.mapping!==undefined){normalized.push({...row,source_type:'official_export',completeness:'official_export_available',completeness_note:'保留匯出檔所有分支；不代表包含附件本體。'});continue;}
  if(!row||typeof row.title!=='string'||!Array.isArray(row.messages)||!row.messages.length||row.messages.some(m=>!m||typeof m.role!=='string'||!(typeof m.content==='string'||Array.isArray(m.content)||m.content&&typeof m.content==='object')))throw Error('日記摘錄需要標題與有效的 messages 原文。');
  const identity={title:row.title,diary_date:row.diary_date??null,messages:row.messages,conversation_id:row.conversation_id??null};
  const digest=await hash(identity);
  normalized.push({...row,local_id:'excerpt-'+digest,source_type:'partial_excerpt',completeness:'partial',content_hash:digest,source_metadata:{project:input?.project??null,note:input?.note??null,complete:input?.complete??null},completeness_note:'部分摘錄；依檔案陣列順序顯示，訊息時間與有效分支未驗證。'});
 }
 let archive=[...(dataset.archive||[])];
 for(const row of normalized){
  const id=conversationId(row);const index=archive.findIndex(c=>conversationId(c)===id);
  if(index<0)archive.push(row);else archive[index]=row;
 }
 archive=archive.map(c=>({...c,possible_matches:[]}));
 const excerpts=archive.filter(c=>c.source_type==='partial_excerpt'),full=archive.filter(c=>c.source_type!=='partial_excerpt');
 for(const a of excerpts)for(const b of full){
  const reasons=[];
  if(a.conversation_id&&(a.conversation_id===b.conversation_id||a.conversation_id===b.id))reasons.push('相同原始 conversation ID');
  if(a.title?.trim()===b.title?.trim())reasons.push('標題相同');
  const texts=visibleMessages(b).map(m=>m.text);
  if(a.messages.some(m=>typeof m.content==='string'&&m.content.trim().length>=40&&texts.some(t=>t.includes(m.content))))reasons.push('原文摘錄相同');
  if(reasons.length){a.possible_matches.push({local_id:conversationId(b),status:'pending_confirmation',reasons});b.possible_matches.push({local_id:a.local_id,status:'pending_confirmation',reasons});}
 }
 return {...dataset,format:'personal-brain-data',schemaVersion:1,archive};
}
