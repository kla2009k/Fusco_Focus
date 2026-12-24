import {api} from './api5.mjs';
function store(mode,run){
  return new Promise((resolve,reject)=>{
    const r=indexedDB.open('FuscoOutbox10',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('jobs',{keyPath:'key'});
    r.onerror=()=>reject(r.error);
    r.onsuccess=()=>{
      const db=r.result,t=db.transaction('jobs',mode),q=run(t.objectStore('jobs'));
      t.oncomplete=()=>{db.close();resolve(q.result)};
      t.onabort=()=>{db.close();reject(t.error)};
    };
  });
}
export const remove=key=>store('readwrite',s=>s.delete(key));
export async function deliver(payload,dest,token){
  await store('readwrite',s=>s.put({key:payload.key,payload,uid:dest.uid,caption:dest.caption}));
  const receipt=await api('submit',payload,token);
  if(receipt.id)await remove(payload.key);
  return receipt;
}
export async function showQueue(uid,host,reload){
  const jobs=await store('readonly',s=>s.getAll());
  host.replaceChildren();
  for(const j of jobs.filter(j=>j.uid===uid)){
    const row=document.createElement('p');
    row.textContent='รอตรวจใบรับ · '+j.caption+' · '+j.payload.images.length+' หน้า ';
    for(const action of ['ส่งซ้ำ','ลบจากคิว']){
      const btn=document.createElement('button');btn.textContent=action;
      btn.onclick=async()=>{
        try{
          if(action==='ส่งซ้ำ')await deliver(j.payload,j);
          else if(confirm('ลบสำเนารอส่งจากเครื่องนี้เท่านั้น?'))await remove(j.key);
          else return;
          await reload();
        }catch(e){alert(e.message)}
      };row.append(btn);
    }
    host.append(row);
  }
}
