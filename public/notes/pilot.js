const el=s=>document.querySelector(s);
const roles=[
 ['นักเรียน · ทดลองฟรี','เปิดสมุดเพื่อจดส่วนตัว หรือใช้รหัสจากครูผ่านหน้าห้องเรียน','เปิดสมุด','/notes/'],
 ['ครู · ทดลองฟรี','เปิดห้องสาธิต แจกใบงานตัวอย่าง ให้นักเรียนส่งคำตอบ แล้วลองตรวจและคืนงาน','เปิดห้องเรียน','/classroom'],
 ['โรงเรียน · สาธิตเท่านั้น','เริ่มจากครู 2 คนกับผู้ทดสอบ 5 คน ยังไม่ใช้รายชื่อ คะแนน หรือไฟล์ส่วนตัวของนักเรียนจริง','ดูห้องเรียน','/classroom']
];
const key='fusco.pilot.role.v1';
function show(i){
 const [title,desc,label,url]=roles[i];
 el('#name').textContent=title;el('#how').textContent=desc;el('#start').textContent=label;el('#start').href=url;
 document.querySelectorAll('nav button').forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
 el('#msg').textContent='ตัวเลือกในเครื่องเท่านั้น ไม่ใช่บัญชีหรือสิทธิ์เข้าถึงข้อมูล';
}
document.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>{show(i);try{localStorage.setItem(key,String(i))}catch{el('#msg').textContent='จำตัวเลือกไม่ได้ แต่ใช้หน้านี้ต่อได้'}});
el('#forget').onclick=()=>{try{localStorage.removeItem(key);show(0);el('#msg').textContent='ล้างตัวเลือกแล้ว'}catch{el('#msg').textContent='ล้างตัวเลือกไม่ได้'}};
let initial=0;
try{initial=Number(localStorage.getItem(key))}catch{}
show(roles[initial]?initial:0);
function quote(){
 const t=el('#teachers'),s=el('#students'),out=el('output');
 if(!t.value||!s.value||!t.validity.valid||!s.validity.valid){out.textContent='กรอกจำนวนเต็ม ครู 1–10,000 คน นักเรียน 1–100,000 คน';return}
 const m=t.valueAsNumber*Number(el('#rate').value);
 out.textContent=m.toLocaleString('th-TH')+' บาท/เดือน · '+(12*m).toLocaleString('th-TH')+' บาท/ปี · พื้นที่ 6 เดือน ≈ '+(s.valueAsNumber*.18).toFixed(2)+' GB';
}
document.addEventListener('input',quote);quote();
