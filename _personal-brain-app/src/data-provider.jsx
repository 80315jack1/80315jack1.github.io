import {mergeDiaryJSON} from './diary-import.mjs';
import {parseTopics,storageKey} from './recollection-import.mjs';
import {receiveCodexResult} from './codex-handoff.mjs';
import React,{createContext,useContext,useEffect,useRef,useState} from 'react';
import defaultCatalog from './brain_materials.json';import defaultPatterns from './pattern_observations.json';
import {validateDataPackage,loadPackage,savePackage} from './data-package.mjs';
import {mergeGPTExport} from './gpt-import.mjs';import ConversationReader from './conversation-reader.jsx';
const Context=createContext(null);
export const useBrainData=()=>useContext(Context);
export default function DataProvider({children}){
 const [dataset,setDataset]=useState({catalog:defaultCatalog,patterns:defaultPatterns});const [ready,setReady]=useState(false);const [open,setOpen]=useState(false);const [reader,setReader]=useState(false);const [busy,setBusy]=useState(false);const [notice,setNotice]=useState('');const input=useRef();const importing=useRef(false);
 const [recollections,setRecollections]=useState(()=>{try{return parseTopics(localStorage.getItem(storageKey)||'null');}catch{return [];}});
 const openImport=()=>{setOpen(true);setNotice('');};
 const receiving=useRef(false);
 useEffect(()=>{
  const params=new URLSearchParams(location.search),nonce=params.get('codexReceive'),opener=window.opener;
  if(!opener||!nonce)return;
  function receive(event){
   if(receiving.current)return;
   try{
    const topics=receiveCodexResult(event,opener,nonce,recollections,localStorage);
    if(!topics)return;
    receiving.current=true;setRecollections(topics);setNotice('Codex 整理已接收：目前 '+topics.length+' 個議題。完成與刪除標記、日記和白板均保留。');
    opener.postMessage({type:'personal-brain-codex-accepted',nonce,count:topics.length},'*');
    params.delete('codexReceive');history.replaceState(null,'',location.pathname+(params.size?'?'+params:'')+location.hash);
   }catch(error){setNotice('接收失敗：'+error.message+'。原始日記與白板未變動。');}
  }
  window.addEventListener('message',receive);return()=>window.removeEventListener('message',receive);
 },[recollections]);
 useEffect(()=>{let active=true;loadPackage().then(data=>{if(data&&active)setDataset(validateDataPackage(data));}).catch(()=>{if(active)setNotice('既有資料無法讀取，請重新匯入；未覆寫原記錄。');}).finally(()=>{if(active)setReady(true);});return()=>{active=false}},[]);
 async function accept(file){if(!file||importing.current)return;importing.current=true;setBusy(true);setNotice('');try{if(file.size>50*1024*1024)throw Error('單一檔案上限 50 MB');const parsed=JSON.parse((await file.text()).replace(/^\uFEFF/,''));if(parsed?.format==='personal-brain-recollections'){
 const incoming=parseTopics(JSON.stringify(parsed));
 const topics=[...new Map([...recollections,...incoming].map(t=>[t.id,t])).values()];
  const saved=JSON.stringify({format:parsed.format,version:parsed.version,topics});parseTopics(saved);
 if(parsed.conversations!==undefined){
  const data=validateDataPackage(mergeGPTExport(dataset,parsed.conversations));
  await savePackage(data);setDataset(data);
 }
 localStorage.setItem(storageKey,saved);setRecollections(topics);setOpen(false);setNotice(`已匯入 ${incoming.length} 個議題，目前共 ${topics.length} 個。`);return;
 }if(Array.isArray(parsed?.selected_ids))throw Error('這是對話 ID 清單，請改選 selected_diary_conversations.json。');const rows=Array.isArray(parsed)?parsed:Array.isArray(parsed?.conversations)?parsed.conversations:null;let data;if(rows){data=await mergeDiaryJSON(dataset,parsed);}else{data=validateDataPackage(parsed);if(!data.archive&&dataset.archive)data={...data,archive:dataset.archive};}validateDataPackage(data);await savePackage(data);setDataset(data);setNotice(rows?`已匯入 ${rows.length} 篇日記／對話，目前共 ${data.archive.length} 篇。素材、模式與白板未變動。`:`已匯入 ${data.catalog.materials.length} 項素材、${data.patterns.patterns.length} 個模式；白板未變動。`);setOpen(false);if(rows)setReader(true);}catch(e){setNotice('匯入失敗：'+e.message)}finally{importing.current=false;setBusy(false);if(input.current)input.current.value='';}}
 if(!ready)return <div className="data-loading">正在讀取本機資料…</div>;
 return <Context.Provider value={{...dataset,recollections,openImport,openConversation:(conversationId,messageId)=>setReader({conversationId,messageId})}}>{children}<div className="data-tools"><button onClick={()=>setReader(true)}>原始對話 · {dataset.archive?.length||0} 篇</button><button onClick={openImport}>請 Codex 統整</button></div>{open&&<div className="source-overlay" role="dialog" aria-modal="true" aria-label="請 Codex 統整"><div className="source-dialog"><header><h2>請 Codex 統整</h2><button onClick={()=>setOpen(false)} aria-label="關閉整理說明">×</button></header><p>把新日記檔案或本機路徑交給 Codex，請它補進現有議題、追蹤後續與反例；不同的新內容再另列。</p><p className="source-intro">這個按鈕不會自動傳送日記或啟動 AI。請把下方指令貼到目前的 Codex 對話，並附上檔案路徑。整理完成後，再由 Codex 協助接回這個頁面。</p><textarea aria-label="給 Codex 的整理指令" readOnly style={{width:'100%',minHeight:160}} value={'請讀取我提供的新日記檔案，與現有議題跨日期比對。保留事件、想法、情緒、行動、後續、修正與原話；有脈絡就串起來，沒有就做議題聚合。保留來源及完整性，資料不足不要補造。請產出更新結果，協助顯示在原本 Personal Brain 的議題盤點，勿公開私人日記。檔案路徑：'}/><button className="outline-button" onClick={async()=>{try{await navigator.clipboard.writeText('請讀取我提供的新日記檔案，與現有議題跨日期比對，保留原話與來源，追蹤後續、反例與修正；資料不足不要補造。產出更新結果並協助接回原本 Personal Brain 議題盤點，勿公開私人日記。檔案路徑：');setNotice('已複製，請貼到 Codex 並補上檔案路徑。');}catch{setNotice('無法自動複製，請選取上方文字手動複製。');}}}>複製整理指令</button></div></div>}{reader&&<ConversationReader archive={dataset.archive||[]} initialConversationId={reader.conversationId} initialMessageId={reader.messageId} onClose={()=>setReader(false)}/>} {notice&&<div className="data-import-notice" role="status">{notice}<button aria-label="關閉資料包提示" onClick={()=>setNotice('')}>×</button></div>}</Context.Provider>;
}


