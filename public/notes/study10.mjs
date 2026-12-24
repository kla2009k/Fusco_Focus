import {api} from './api5.mjs';
const $=s=>document.getElementById(s);
function button(host,text,fn){
  const b=document.createElement('button');b.textContent=text;b.onclick=fn;host.append(b);return b;
}
function equation(line){
  const m=line.replaceAll(' ','').replaceAll('−','-').match(/^([+-]?(?:\d+(?:\.\d+)?)?)x([+-]\d+(?:\.\d+)?)?=([+-]?\d+(?:\.\d+)?)$/i);
  if(!m)return null;
  const a=m[1]==='-'?-1:Number(m[1].replace(/^\+$/,'1')||1),b=Number(m[2]||0),c=Number(m[3]);
  return a&&[a,b,c,(c-b)/a].every(Number.isFinite)?{a,b,c,x:(c-b)/a}:null;
}
function practice(){
  $('random10').onclick=()=>{
    const a=2+Math.floor(Math.random()*8),x=1+Math.floor(Math.random()*12),b=Math.floor(Math.random()*12);
    $('steps10').value=a+'x + '+b+' = '+(a*x+b);$('hint10').textContent='ลองเขียนวิธีทำต่อบรรทัดใหม่';
  };
  $('check10').onclick=()=>{
    const lines=$('steps10').value.trim().split(/\n+/).map(equation),out=$('hint10');
    const bad=lines.findIndex(e=>!e);
    if(bad>=0){out.textContent='บรรทัด '+(bad+1)+' ต้องอยู่ในรูป ax + b = c โดย a ไม่เป็นศูนย์';return}
    const err=lines.findIndex(e=>Math.abs(e.x-lines[0].x)>1e-8);
    const last=lines.at(-1);
    out.textContent=err>=0?'คำตอบเปลี่ยนที่บรรทัด '+(err+1)+' ลองตรวจเครื่องหมายและทำเหมือนกันทั้งสองข้าง':
      last.b?'คำตอบยังสอดคล้องกัน ลองลบ ('+last.b+') ทั้งสองข้าง':
      last.a!==1?'ลองหารทั้งสองข้างด้วย '+last.a:'คำตอบสอดคล้องกันทุกบรรทัด · x = '+last.x;
  };
}
export function predict(input,layers){
  let values=input;
  layers.forEach(({W,b},k)=>{
    values=b.map((bias,j)=>{
      const v=values.reduce((s,x,i)=>s+x*W[i][j],bias);
      return k===0?Math.max(0,v):v;
    });
  });
  return values.map((v,i)=>({i,v})).sort((a,b)=>b.v-a.v);
}
function digits(){
  const c=$('digitPad'),g=c.getContext('2d'),out=$('digitAnswer');
  let down=false,weights;
  function point(e){
    const r=c.getBoundingClientRect();return [(e.clientX-r.left)*224/r.width,(e.clientY-r.top)*224/r.height];
  }
  c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);down=true;g.lineWidth=20;g.lineCap=g.lineJoin='round';g.beginPath();g.moveTo(...point(e))};
  c.onpointermove=e=>{if(down){g.lineTo(...point(e));g.stroke()}};
  c.onpointerup=c.onpointercancel=()=>down=false;
  $('erase10').onclick=()=>{g.clearRect(0,0,224,224);out.textContent=''};
  $('guess10').onclick=async()=>{
    try{
      let l=224,t=224,r=0,b=0;
      const a=g.getImageData(0,0,224,224).data;
      for(let y=0;y<224;y++)for(let x=0;x<224;x++)if(a[4*(y*224+x)+3]){
        l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
      }
      if(b<=t||r<=l){out.textContent='ลองเขียนตัวเลขก่อน';return}
      const d=document.createElement('canvas');d.width=d.height=128;
      const ctx=d.getContext('2d'),w=Math.min(96,120*(r-l)/(b-t));
      ctx.drawImage(c,l,t,r-l+1,b-t+1,64-w/2,4,w,120);
      const v=ctx.getImageData(0,0,128,128).data,xs=Array(64).fill(0);
      for(let y=0;y<128;y++)for(let x=0;x<128;x++)xs[(y>>4)*8+(x>>4)]+=v[(y*128+x)*4+3]/65280;
      weights??=await fetch('./digits10.json').then(r=>r.json());
      const top=predict(xs,weights);
      out.textContent='น่าจะเป็น '+top[0].i+' · ตัวเลือกอื่น '+top[1].i+' หรือ '+top[2].i+' · ตรวจด้วยตัวเอง';
    }catch{out.textContent='โหลดโมเดลไม่ได้'}
  };
}
export function study({book,page,render,extract,outline,backup,restore,dest}){
  const dlg=$('study10'),results=$('results10');
  let generation=0;
  function reset(){results.replaceChildren();return ++generation}
  const goto=i=>{dlg.close();page(i)};
  $('studyBtn').onclick=()=>{
    if(!book())return;
    reset();$('ocrBox10').hidden=true;$('raw10').value='';$('ocr10').hidden=!dest;$('slot10').value=book().name.slice(0,80);$('vaultMsg').textContent='';
    $('vault10').hidden=!dest;dlg.showModal();dlg.scrollTop=0;
  };
  dlg.onclose=()=>{reset();$('erase10').click()};
  $('closeStudy').onclick=()=>dlg.close();
  $('stars10').onclick=()=>{
    reset();book().pages.forEach((p,i)=>{if(p.star)button(results,'★ หน้า '+(i+1),()=>goto(i))});
    if(!results.childElementCount)results.textContent='กด ☆ ในสมุดเพื่อติดดาวก่อน';
  };
  $('outline10').onclick=async()=>{
    const seq=reset();
    try{
      const lines=await outline();
      if(generation!==seq)return;
      for(const [title,index] of lines)button(results,title+' · หน้า '+(index+1),()=>goto(index));
      if(!lines.length)results.textContent='เปิดหน้า PDF ที่มีสารบัญฝังไว้ก่อน';
    }catch{results.textContent='อ่านสารบัญนี้ไม่ได้'}
  };
  $('read10').onclick=()=>{
    const seq=reset(),list=book().pages;
    let start=0;
    async function more(){
      const end=Math.min(start+8,list.length);
      for(;start<end;start++){
        const i=start,c=document.createElement('canvas');await render(list[i],c);
        if(generation!==seq)return;
        const img=new Image();img.src=c.toDataURL('image/jpeg',.85);img.alt='หน้า '+(i+1);
        button(results,'เปิดแก้ไขหน้า '+(i+1),()=>goto(i)).append(img);
      }
      if(start<list.length)button(results,'อ่านต่ออีก 8 หน้า',e=>{e.target.remove();more()});
    }
    more();
  };
  $('search10').onclick=async()=>{
    const seq=reset(),query=$('find10').value.trim().toLowerCase();
    if(!query){results.textContent='ใส่คำค้นก่อน';return}
    const pages=book().pages;
    for(let i=0;i<pages.length;i++){
      const s=await extract(pages[i]);if(seq!==generation)return;
      const pos=s.toLowerCase().indexOf(query);
      if(pos>=0)button(results,'หน้า '+(i+1)+' · '+s.slice(Math.max(0,pos-18),pos+60),()=>goto(i));
    }
    if(!results.childElementCount)results.textContent='ไม่พบข้อความ · ไม่รวมภาพสแกนและลายมือ';
  };
  for(const mode of ['cards10','summary10'])$(mode).onclick=async()=>{
    const seq=reset(),b=book(),s=await extract(b.pages[b.i]);if(generation!==seq)return;
    const lines=s.split(/[\n.!?。]+/).map(x=>x.trim()).filter(x=>x.length>4);
    if(!lines.length){results.textContent='หน้านี้ไม่มีข้อความที่อ่านได้ ลองหน้าที่มีตัวพิมพ์หรือ PDF แบบข้อความ';return}
    if(mode==='cards10'){
      for(const line of lines.slice(0,12)){
        const word=(line.match(/[\p{L}\p{M}\d]+/gu)||[]).sort((a,b)=>b.length-a.length)[0];
        if(!word)continue;
        const front=line.replace(word,'_____');button(results,front,e=>e.target.textContent=e.target.textContent===front?line:front);
      }
    }else{
      const words=x=>x.toLowerCase().match(/[\p{L}\p{M}\d]{2,}/gu)||[];
      const freq=new Map();
      for(const w of words(s))freq.set(w,1+(freq.get(w)||0));
      const rank=lines.map((line,i)=>({line,i,score:words(line).reduce((n,w)=>n+freq.get(w),0)/Math.sqrt(line.length)}));
      results.textContent='ประโยคสำคัญจากข้อความต้นฉบับ\n'+rank.sort((a,b)=>b.score-a.score).slice(0,3).sort((a,b)=>a.i-b.i).map(r=>'• '+r.line).join('\n');
      results.style.whiteSpace='pre-line';
    }
  };
  for(const push of [true,false])$(push?'push10':'pull10').onclick=async()=>{
    const slot=$('slot10').value.trim(),key='rev10:'+dest.uid+':'+slot;
    try{
      if(!slot)throw Error('ตั้งชื่อช่องก่อน');
      if(push&&!confirm('สำรองสมุดทั้งเล่มรวมไฟล์ต้นฉบับลงฐานส่วนตัวในเครื่องนี้?'))return;
      const data={book:slot};
      if(push){data.payload=JSON.stringify(await backup());data.rev=Number(sessionStorage.getItem(key)||0)}
      const r=await api('vault',data);
      sessionStorage.setItem(key,String(r.rev));
      if(push)$('vaultMsg').textContent='บันทึกสำเนาที่ '+r.rev+' แล้ว';
      else{dlg.close();await restore(new Blob([r.payload]))}
    }catch(e){$('vaultMsg').textContent=e.message}
  };
  $('extract10').onclick=async()=>{
    const seq=reset(),b=book(),s=await extract(b.pages[b.i]);
    if(seq!==generation)return;
    $('raw10').value=s;$('ocrBox10').hidden=false;
    results.textContent=s?'ข้อความจาก PDF หรือตัวพิมพ์ อาจรวมชั้นข้อความที่มองไม่เห็น':'ไม่มีชั้นข้อความ ลอง Windows OCR หากเปิดจากห้องเรียน';
  };
  $('ocr10').onclick=async()=>{
    if(!confirm('ประมวลผลภาพหน้าปัจจุบันผ่าน Windows OCR บนเครื่องนี้? สร้างไฟล์ชั่วคราว ไม่ส่งให้ครู'))return;
    const seq=reset(),b=book(),c=document.createElement('canvas');
    $('ocrBox10').hidden=true;results.textContent='กำลังอ่านข้อความ…';
    try{
      await render(b.pages[b.i],c);
      const {text}=await api('ocr',{image:c.toDataURL()});
      if(generation!==seq)return;
      $('raw10').value=text;$('ocrBox10').hidden=false;
      results.textContent=text?'ตรวจตัวเลขและเครื่องหมายก่อนนำไปใช้':'ไม่พบข้อความ';
    }catch(e){if(generation===seq)results.textContent=e.message}
  };
  $('transfer10').onclick=()=>{
    const lines=$('raw10').value.split(/\n/).filter(s=>s.includes('='));
    if(!lines.length){results.textContent='เติมสมการที่มีเครื่องหมาย = ก่อน';return}
    $('steps10').value=lines.join('\n');
    $('steps10').closest('details').open=true;
    $('steps10').focus();
  };
  digits();practice();
}
