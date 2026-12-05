// Keep the original localStorage record as a migration backup.
let connection;
function database(){
 if(!connection)connection=new Promise((resolve,reject)=>{
  const req=indexedDB.open('personal-brain-whiteboard',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('boards');
  req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();connection=null;};resolve(db);};
  req.onerror=()=>{connection=null;reject(req.error);};
 });
 return connection;
}
export async function loadBoardRecord(){
 const db=await database();
 return new Promise((resolve,reject)=>{const req=db.transaction('boards').objectStore('boards').get('current');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
}
let pending=Promise.resolve();
export function saveBoardRecord(board){
 const snapshot=structuredClone(board);
 const save=async()=>{const db=await database();await new Promise((resolve,reject)=>{const tx=db.transaction('boards','readwrite');tx.objectStore('boards').put(snapshot,'current');tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('保存失敗'));tx.onerror=()=>reject(tx.error);});};
 pending=pending.catch(()=>{}).then(save);return pending;
}
