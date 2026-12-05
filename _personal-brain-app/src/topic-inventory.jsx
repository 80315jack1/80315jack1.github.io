import React,{useEffect,useState} from 'react';
import {ArrowLeft,ArrowUpRight,Check,Trash2} from 'lucide-react';

import './topic-inventory.css';
import {useBrainData} from './data-provider.jsx';

const fields=[['situation','當時發生什麼'],['thought','我的想法／情緒'],['action','行動'],['outcome','後來實際發生什麼'],['revision','想法的修正']];
const dateLabel=date=>date.slice(5).replace('-','/');

export default function TopicInventory(){
 const {recollections,openImport,archive}=useBrainData();
 const [selected,setSelected]=useState(null);
 const [marks,setMarks]=useState(()=>{try{const v=JSON.parse(localStorage.getItem('personal-brain-topic-marks-v1')||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch{return {};}});
 const [feedback,setFeedback]=useState(''),[removed,setRemoved]=useState(null);
 function change(id,patch){
  const next={...marks,[id]:{...marks[id],...patch}};
  try{localStorage.setItem('personal-brain-topic-marks-v1',JSON.stringify(next));setMarks(next);setFeedback('');return true;}
  catch{setFeedback('無法儲存狀態，請稍後再試；這次操作未套用。');return false;}
 }
 function remove(item){const previous=marks[item.id]||{};if(change(item.id,{deleted:true})){setRemoved({id:item.id,title:item.title,previous});setSelected(null);}}
 const visible=recollections.filter(t=>!marks[t.id]?.deleted);
 const actions=item=><div className="topic-actions"><button className={marks[item.id]?.completed?'topic-completed':''} aria-label={(marks[item.id]?.completed?'取消完成：':'完成議題：')+item.title} aria-pressed={!!marks[item.id]?.completed} onClick={()=>change(item.id,{completed:!marks[item.id]?.completed})}><Check size={14}/>{marks[item.id]?.completed?'已完成':'完成'}</button><button className="topic-delete" aria-label={'刪除議題：'+item.title} onClick={()=>remove(item)}><Trash2 size={14}/>刪除</button></div>;
 const status=<>{feedback&&<p role="alert">{feedback}</p>}{removed&&<div className="topic-removed" role="status"><span>已刪除「{removed.title}」</span><button onClick={()=>{if(change(removed.id,{...removed.previous,deleted:false}))setRemoved(null);}}>復原刪除</button></div>}</>;

 const topic=visible.find(item=>item.id===selected);
 useEffect(()=>{document.querySelector('.inventory-page')?.scrollTo(0,0);},[selected]);
 if(!topic)return <main className="inventory-page"><header className="inventory-heading"><div><span className="inventory-eyebrow">議題盤點</span><h1>回想當時，我在處理什麼？</h1><p>跨日期的變化整理成脈絡；還沒有前後證據的，先把相關片段放在一起。</p></div></header>{!!recollections.length&&<p className="review-boundary">目前 {visible.length} 個可見議題 · 最新紀錄 {recollections.flatMap(t=>t.events.map(e=>e.date)).sort().at(-1)}</p>}<button className="rescan-topics" onClick={openImport}>請 Codex 統整</button>{!recollections.length&&<section className="inventory-empty"><h2>{archive?.length?'已保存 '+archive.length+' 篇原始對話':'等待 Codex 整理結果'}</h2><p>把新日記檔案交給 Codex，請它更新脈絡與議題。這裡顯示整理結果，不會自行呼叫 AI。</p></section>}{status}{!!recollections.length&&!visible.length&&<p>議題已全部刪除。原始日記仍保留。</p>}<div className="cross-pattern-map">{visible.map(item=><article className="cross-pattern-tile managed-topic" key={item.id}><button className="topic-open" onClick={()=>setSelected(item.id)}><div className="topic-tile-top"><span className="topic-status">{item.kind}</span>{marks[item.id]?.completed&&<span className="topic-status">✓ 已完成</span>}</div><h2>{item.title}</h2><p>{item.description}</p><footer><span>{dateLabel(item.events[0].date)} – {dateLabel(item.events.at(-1).date)}</span><span>回看 <ArrowUpRight size={13}/></span></footer></button>{actions(item)}</article>)}</div><p className="review-boundary">由 Codex 跨篇整理；原始日記與白板保留。</p></main>;
 const thread=topic.kind==='脈絡整理';
 return <main className="inventory-page review-page">
  <div className="inventory-top"><button className="back-to-map" onClick={()=>setSelected(null)}><ArrowLeft size={16}/> 議題盤點</button><span>{topic.kind}</span></div>
  {status}{actions(topic)}<header className="review-heading"><h1>{topic.title}</h1><p>{topic.description}</p><p className="review-boundary">日期採日記紀錄日期。</p></header>
  <section className="recollection-section"><h2>1. {thread?'事件時間線':'相關情境、想法與情緒'}</h2>
   <ol className="recollection-list">{topic.events.map(e=><li key={e.date+e.title}><h3><time dateTime={e.date}>{dateLabel(e.date)}</time>{e.title}</h3><dl>{fields.filter(([key])=>thread||e[key]).map(([key,label])=><React.Fragment key={key}><dt>{label}</dt><dd>{e[key]||'資料不足'}</dd></React.Fragment>)}</dl></li>)}</ol>
  </section>
  {thread&&<section className="recollection-section"><h2>2. 思考脈絡</h2><p>{topic.flow}</p></section>}
  <section className="recollection-section"><h2>{thread?'3.':'2.'} 當時最有感的句子</h2>{topic.events.filter(e=>e.quote).map(e=><blockquote key={e.date+e.title}>「{e.quote}」 <time dateTime={e.date}>{dateLabel(e.date)}</time></blockquote>)}</section>
  <section className="recollection-section"><h2>{thread?'4. 目前工作模型':'3. 可以一起看的問題'}</h2><p>{topic.model}</p></section>
  <section className="recollection-section"><h2>{thread?'5.':'4.'} 還沒解決／待驗證</h2><p>{topic.open}</p></section>
  {visible.some(t=>t.id===topic.related)&&<button className="back-to-map" onClick={()=>setSelected(topic.related)}>看蘭嶼之後的變化 <ArrowUpRight size={13}/></button>}
 </main>;
}
