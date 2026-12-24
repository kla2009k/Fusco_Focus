import {api,esc,toast,brand} from './ui.js';

function rooms(){
  try{return JSON.parse(localStorage.fuscoRooms||'[]').filter(c=>/^[A-Z2-9]{6}$/.test(c)).slice(0,24);}
  catch{return [];}
}
export function remember(code){
  try{localStorage.fuscoRooms=JSON.stringify([code,...rooms().filter(c=>c!==code)].slice(0,24));}catch{}
}
const stamp=t=>new Date(t*1000).toLocaleString('th-TH',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
export function stage(a,w,time){
  if(w?.returnedAt)return 'แก้ไขแล้วส่งใหม่';
  if(w?.submittedAt)return w.reviewedAt?'ตรวจแล้ว':w.late?'ส่งช้า':'ส่งแล้ว';
  return a.dueAt && a.dueAt<=time?'เลยกำหนด':'ยังไม่ส่ง';
}
export function watcher(code,initial){
  remember(code);
  const key='notify:'+code;
  const btn=document.getElementById('notify-class');
  const sync=()=>btn.textContent=localStorage[key]==='yes'?'ปิดแจ้งเตือนห้องนี้':'แจ้งเตือนขณะเปิดห้อง';
  sync();
  btn.onclick=async()=>{
    if(localStorage[key]==='yes'){localStorage.removeItem(key);sync();return;}
    if(!('Notification' in window && 'serviceWorker' in navigator))return toast('เบราว์เซอร์นี้ใช้การแจ้งเตือนในหน้าเรียนเท่านั้น');
    try{
      if(await Notification.requestPermission()!=='granted')return toast('ยังไม่ได้อนุญาตการแจ้งเตือน');
      await navigator.serviceWorker.register('/sw.js');
      localStorage[key]='yes';sync();toast('แจ้งเตือนเฉพาะระหว่างเปิดหน้าห้องเรียนนี้');
    }catch{toast('เปิดการแจ้งเตือนไม่สำเร็จ',true);}
  };
  const seen=new Set();
  function check(state,first=false){
    for(const a of state.assignments){
      const w=state.works[a.id];
      const events=[['new','มีใบงานใหม่']];
      if(w?.returnedAt)events.push(['return'+w.returnedAt,'ครูส่งงานคืนให้แก้ไข']);
      else if(w?.reviewedAt&&w.submittedAt)events.push(['grade'+w.reviewedAt,'ครูตรวจงานแล้ว']);
      if(a.dueAt && !w?.submittedAt && a.dueAt>state.serverTime && a.dueAt-state.serverTime<=86400)
        events.push(['due','ใกล้ครบกำหนดใน 24 ชั่วโมง']);
      for(const [type,title] of events){
        const tag=code+a.id+type;
        if(seen.has(tag))continue;
        seen.add(tag);
        if(first && type!=='due')continue;
        if(sessionStorage.getItem('alert:'+tag))continue;
        sessionStorage.setItem('alert:'+tag,'1');
        toast(title+' · '+a.title);
        if(localStorage[key]==='yes'&&window.Notification?.permission==='granted'){
          navigator.serviceWorker.ready.then(reg=>reg.showNotification('Fusco · '+title,{body:'เปิดห้องเรียนเพื่อดูรายละเอียด',tag})).catch(()=>{});
        }
      }
    }
  }
  check(initial,true);return check;
}
export async function classwork(){
  const host=document.getElementById('app');
  host.innerHTML='<main class="workhome"><header>'+brand+'<a href="/classroom" class="button">เข้าห้องเรียน</a></header><h1>งานของฉัน</h1><p id="workSummary" role="status">กำลังตรวจงานจากห้องที่เคยเข้าบนเครื่องนี้…</p><nav id="workFilter"></nav><div id="workList"></div><small>เฉพาะห้องที่ยังมีสิทธิ์บนเบราว์เซอร์นี้ · เปิดงานเพื่อเข้าคาบและเริ่มแสดงสถานะหากคาบยังไม่จบ</small></main>';
  const results=await Promise.allSettled(rooms().map(code=>api('/student/'+code+'?light=1')));
  let tasks=[],failed=0;
  for(const r of results){
    if(r.status!=='fulfilled'){failed++;continue;}
    const s=r.value;
    for(const a of s.assignments){
      const w=s.works[a.id],done=!!w?.submittedAt,remaining=a.dueAt-s.serverTime;
      const closed=!s.room.active&&!a.dueAt&&!w?.returnedAt&&!done;
      tasks.push({a,w,room:s.room,done,closed,soon:!done&&remaining>0&&remaining<=604800,
        status:closed?'ปิดรับแล้ว':stage(a,w,s.serverTime)});
    }
  }
  tasks.sort((x,y)=>Number(x.done)-Number(y.done)||(x.a.dueAt||Infinity)-(y.a.dueAt||Infinity));
  const filters={'ต้องทำ':t=>!t.done&&!t.closed,'ใน 7 วัน':t=>t.soon,'เลยกำหนด':t=>t.status==='เลยกำหนด','ส่งคืน':t=>!!t.w?.returnedAt,'ส่งแล้ว':t=>t.done,'ทั้งหมด':()=>true};
  document.getElementById('workSummary').textContent='ครบกำหนดใน 7 วัน '+tasks.filter(filters['ใน 7 วัน']).length+' งาน · คืนให้แก้ '+tasks.filter(filters['ส่งคืน']).length+' งาน'+(failed?' · ตรวจไม่ได้ '+failed+' ห้อง กรุณาเข้าห้องใหม่':'');
  const nav=document.getElementById('workFilter');
  for(const [label,test] of Object.entries(filters)){
    const b=document.createElement('button');b.className='button small';b.textContent=label;nav.append(b);
    b.onclick=()=>{
      for(const child of nav.children)child.setAttribute('aria-pressed',child===b?'true':'false');
      document.getElementById('workList').innerHTML=tasks.filter(test).map(({a,w,room,status})=>
        '<a class="workrow" href="/student/'+encodeURIComponent(room.code)+'#task='+encodeURIComponent(a.id)+'"><div><small>'+esc(room.name)+' · '+esc(a.topic||'ใบงาน')+'</small><h2>'+esc(a.title)+'</h2><span>'+(a.dueAt?'ส่ง '+stamp(a.dueAt):'ไม่กำหนดวันส่ง')+'</span></div><strong>'+status+(w?.score!=null?' · '+w.score+'/'+(a.maxPoints||10):'')+' ↗</strong></a>'
      ).join('')||'<p>ไม่มีงานในรายการนี้</p>';
    };
  }
  nav.firstChild.click();
}
