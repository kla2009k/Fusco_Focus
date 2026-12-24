let promptEvent;
const standalone=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone;
function installed(){
 const b=document.getElementById("install");
 if(b){b.textContent="เปิดอยู่ในแอปแล้ว";b.disabled=true}
}
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();promptEvent=e});
window.addEventListener("appinstalled",()=>{promptEvent=null;installed()});
document.addEventListener("DOMContentLoaded",()=>{
 const b=document.getElementById("install");
 b.hidden=false;
 if(standalone())installed();
 const d=document.createElement("dialog");d.id="installHelp";
 d.innerHTML='<form method="dialog"><button aria-label="ปิด">×</button></form><h2>ติดตั้ง Fusco</h2><p>ใช้เว็บแอปบนเครื่องส่วนตัว เปิดจากไอคอนได้โดยไม่ต้องโหลด APK</p><b>iPhone / iPad</b><p>เปิดใน Safari → แชร์ → เพิ่มไปยังหน้าจอโฮม → เปิดเป็นเว็บแอป (ถ้ามี) → เพิ่ม</p><b>Android</b><p>Chrome → ⋮ → เพิ่มลงในหน้าจอหลัก → ติดตั้งแอป</p><b>Windows / Mac</b><p>ใน Chrome หรือ Edge มองหาไอคอนติดตั้งที่แถบที่อยู่ หรือคำสั่งติดตั้งในเมนูเบราว์เซอร์</p><hr>ถ้าไม่พบ ให้เปิดลิงก์ HTTPS ในเบราว์เซอร์หลักแทนหน้าต่างในแชต สำรอง .fusco ก่อนเปลี่ยนเครื่องหรือเปิดจากไอคอนครั้งแรก</dialog>';
 document.body.append(d);
 b.onclick=async()=>{
  if(promptEvent){
   const event=promptEvent;promptEvent=null;
   try{await event.prompt();await event.userChoice;return}catch{}
  }
  d.showModal();
 };
 const state=t=>{for(const x of document.querySelectorAll(".availability"))x.textContent=t};
 if("serviceWorker" in navigator){
  navigator.serviceWorker.register("/sw.js",{updateViaCache:"none"}).then(async r=>{
   const ready=await navigator.serviceWorker.ready;
   const show=()=>state(r.waiting?"มีรุ่นใหม่ • สำรองแล้วปิดทุกแท็บเพื่ออัปเดต":"พร้อมเปิดออฟไลน์");
   show();r.addEventListener("updatefound",()=>r.installing?.addEventListener("statechange",show));
  }).catch(()=>state("ออฟไลน์ยังไม่พร้อม"));
  setTimeout(()=>{if(!navigator.serviceWorker.controller)state("ยังไม่ยืนยันออฟไลน์ • ลองโหลดใหม่")},18000);
 }else state("ออฟไลน์ยังไม่พร้อม");
});

document.addEventListener('click',event=>{
 const link=event.target.closest('a[href^="/classroom"]');
 if(!link||navigator.onLine)return;
 event.preventDefault();
 let notice=document.getElementById('offlineClass');
 if(!notice){
   notice=document.createElement('dialog');
   notice.id='offlineClass';
   notice.innerHTML='<h2>ห้องเรียนต้องออนไลน์</h2><p>ตอนนี้ยังเขียนสมุดและเปิดเอกสารในเครื่องได้ ลองเข้าห้องอีกครั้งเมื่อเชื่อมต่อแล้ว</p><form method="dialog"><button>กลับ</button> <a href="/notes/">เปิดสมุด</a></form>';
   document.body.append(notice);
 }
 notice.showModal();
});
