import {mergeDiaryJSON} from './diary-import.mjs';
import {parseTopics,storageKey} from './recollection-import.mjs';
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
 return <Context.Provider value={{...dataset,recollections,openImport,openConversation:(conversationId,messageId)=>setReader({conversationId,messageId})}}>{children}<div className="data-tools"><button onClick={()=>setReader(true)}>原始對話 · {dataset.archive?.length||0} 篇</button><button onClick={openImport}>匯入 JSON</button></div>{open&&<div className="source-overlay" role="dialog" aria-modal="true" aria-label="匯入 Personal Brain 資料包" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();accept(e.dataTransfer.files[0]);}}><div className="source-dialog"><header><h2>匯入 JSON</h2><button onClick={()=>setOpen(false)} aria-label="關閉資料包匯入">×</button></header><p className="source-intro">可選擇或拖入完整日記、議題整理或 Personal Brain 資料包。每檔上限 50 MB；網站會辨認檔案類型。</p><p className="source-intro">GPT 對話會加入原文資料庫，同 ID 更新而不重複；素材包只更新素材與模式。白板不變動，不做新的 AI 分析，資料只存在此瀏覽器，不上傳 GitHub。</p><div className="archive-drop-zone"><strong>把 JSON 拖到這裡，或按下方選擇檔案</strong><input ref={input} type="file" accept=".json,application/json" aria-label="選擇 Personal Brain 資料包" disabled={busy} onChange={e=>accept(e.target.files[0])}/></div>{busy&&<p>核對分支與保存中，請稍候…</p>}<p className="source-intro">目前 {dataset.archive?.length||0} 篇完整對話 · {dataset.catalog.materials.length} 項素材 · {dataset.patterns.patterns.length} 個模式</p><small>只有 ID 的清單與白板 JSON 仍需使用各自的用途，不能代替對話原文。</small></div></div>}{reader&&<ConversationReader archive={dataset.archive||[]} initialConversationId={reader.conversationId} initialMessageId={reader.messageId} onClose={()=>setReader(false)}/>} {notice&&<div className="data-import-notice" role="status">{notice}<button aria-label="關閉資料包提示" onClick={()=>setNotice('')}>×</button></div>}</Context.Provider>;
}


