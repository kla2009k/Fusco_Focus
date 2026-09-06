import {$, toast} from './ui.js';
import {notebook,paintPaper,loadWorksheet} from './ink.js';

export function notebookEditor(host, work, assignment, onChange, isLocked) {
  let active=0,mode='pen',color='#244b40',width=3,zoom=1,penOnly=false,image=null,destroyed=false;
  const pages=[], originals=work.pages?.length?work.pages:[{paper:assignment.image?'worksheet':'grid',strokes:work.strokes||[]}];
  host.innerHTML=`<div class="notebook-toolbar" role="group" aria-label="เครื่องมือสมุด">
    <div class="ink-modes">${[['pen','ปากกา','✎'],['highlight','ไฮไลต์','▰'],['erase','ยางลบ','▱'],['line','เส้นตรง','╱'],['hand','เลื่อนกระดาษ','✥']].map(([m,label,symbol])=>`<button class="tool" data-ink-mode="${m}" aria-label="${label}" title="${label}"><span aria-hidden="true">${symbol}</span><small>${label}</small></button>`).join('')}</div>
    <div class="ink-options"><label class="ink-color-label">สี<input type="color" id="ink-color" value="#244b40" aria-label="สีปากกา"></label>${['#244b40','#386fa4','#bc5847','#e4b62b'].map(c=>`<button class="ink-swatch" data-ink-color="${c}" aria-label="เลือกสี ${c}"></button>`).join('')}<label class="ink-width-label">ขนาด<input type="range" id="stroke-width" min="1" max="12" value="3" aria-label="ความหนาปากกา"></label><button class="tool" id="undo-tool" aria-label="ย้อนกลับ" title="Ctrl/⌘ Z">↶</button><button class="tool" id="redo-tool" aria-label="ทำซ้ำ" title="Ctrl/⌘ Shift Z">↷</button><button class="tool" id="clear-tool">ล้างหน้า</button></div>
  </div>
  <div class="notebook-settings"><label>กระดาษ<select id="paper-style" aria-label="รูปแบบกระดาษ"><option value="grid">ตาราง</option><option value="lined">เส้นบรรทัด</option><option value="dots">จุด</option><option value="blank">ว่าง</option>${assignment.image?'<option value="worksheet">เขียนบนรูปโจทย์</option>':''}</select></label><label class="pen-only"><input type="checkbox" id="pen-only">ใช้ปากกาสไตลัสเท่านั้น</label><div class="zoom-tools"><button class="tool" id="zoom-out" aria-label="ย่อกระดาษ">−</button><button class="tool" id="zoom-fit" aria-label="พอดีหน้าจอ">100%</button><button class="tool" id="zoom-in" aria-label="ขยายกระดาษ">+</button></div><button class="tool" id="notebook-focus">ขยายพื้นที่เขียน</button></div>
  <div class="notebook-viewport" tabindex="0" aria-label="สมุดเขียนและเลื่อนกระดาษ"><div class="notebook-surface"></div></div>
  <div class="notebook-pages"><div class="page-navigation"><button class="tool" id="page-prev" aria-label="หน้าก่อนหน้า">‹</button><span id="page-position" role="status"></span><button class="tool" id="page-next" aria-label="หน้าถัดไป">›</button><button class="tool" id="page-add" aria-label="เพิ่มหน้ากระดาษ">+ เพิ่มหน้า</button><button class="tool" id="page-delete" aria-label="ลบหน้ากระดาษ">ลบหน้า</button></div><button class="button small" id="download-page" aria-label="ดาวน์โหลดหน้านี้">ดาวน์โหลด PNG</button></div><p class="notebook-hint">ย้อนกลับ Ctrl/⌘ Z · ทำซ้ำ Ctrl/⌘ Shift Z · เลือกมือเพื่อเลื่อนตอนซูม · สูงสุด 20 หน้า</p>`;
  const view=host.querySelector('.notebook-viewport'),surface=host.querySelector('.notebook-surface');
  host.querySelectorAll('[data-ink-color]').forEach(b=>{b.style.backgroundColor=b.dataset.inkColor;});
  const current=()=>pages[active];
  function count(){return pages.reduce((n,p)=>n+p.ink.count,0);}
  function resize(){if(!current())return;current().sheet.style.width=`${Math.max(1,view.clientWidth-24)*zoom}px`;$('#zoom-fit').textContent=`${Math.round(zoom*100)}%`;}
  function sync(){
    if(!current())return;
    pages.forEach((p,i)=>{p.sheet.hidden=i!==active;p.canvas.id=i===active?'ink-canvas':'';});
    $('#page-position').textContent=`${active+1} / ${pages.length}`;
    $('#paper-style').value=current().paper;
    $('#page-prev').disabled=active===0;$('#page-next').disabled=active===pages.length-1;
    $('#page-add').disabled=isLocked()||pages.length>=20;$('#page-delete').disabled=isLocked()||pages.length===1;
    $('#clear-tool').disabled=isLocked();$('#paper-style').disabled=isLocked();
    $('#undo-tool').disabled=isLocked()||!current().ink.canUndo;$('#redo-tool').disabled=isLocked()||!current().ink.canRedo;
    host.querySelectorAll('[data-ink-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.inkMode===mode);b.setAttribute('aria-pressed',b.dataset.inkMode===mode);});
    resize();
  }
  function change(){onChange();sync();}
  function add(model){
    const sheet=document.createElement('div');sheet.className='notebook-sheet';
    const background=document.createElement('canvas'),canvas=document.createElement('canvas');
    for(const c of [background,canvas]){c.width=800;c.height=480;sheet.append(c);}
    background.className='paper-background';background.setAttribute('aria-hidden','true');canvas.setAttribute('aria-label','พื้นที่เขียนด้วยปากกา ใช้ช่องพิมพ์ด้านบนเป็นทางเลือก');
    surface.append(sheet);
    const ink=notebook(canvas,model.strokes||[],change,isLocked,{full:()=>count()>=34000,limit:()=>toast('สมุดเต็มแล้ว ลบบางเส้นเพื่อเขียนต่อ',true)});
    ink.setColor(color);ink.setWidth(width);ink.setMode(mode);ink.setPenOnly(penOnly);
    pages.push({paper:model.paper,ink,canvas,background,sheet});paintPaper(background,model.paper,image);
  }
  originals.forEach(add);sync();
  loadWorksheet(assignment.image).then(value=>{if(destroyed)return;image=value;pages.forEach(p=>paintPaper(p.background,p.paper,image));}).catch(()=>toast('โหลดรูปโจทย์ไม่สำเร็จ กรุณาเปิดใบงานอีกครั้ง',true));
  host.querySelectorAll('[data-ink-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.inkMode;pages.forEach(p=>p.ink.setMode(mode));sync();});
  const setColor=c=>{color=c;$('#ink-color').value=c;pages.forEach(p=>p.ink.setColor(c));};
  $('#ink-color').oninput=e=>setColor(e.target.value);host.querySelectorAll('[data-ink-color]').forEach(b=>b.onclick=()=>setColor(b.dataset.inkColor));
  $('#stroke-width').oninput=e=>{width=Number(e.target.value);pages.forEach(p=>p.ink.setWidth(width));};
  $('#pen-only').onchange=e=>{penOnly=e.target.checked;pages.forEach(p=>p.ink.setPenOnly(penOnly));};
  $('#undo-tool').onclick=()=>current().ink.undo();$('#redo-tool').onclick=()=>current().ink.redo();
  $('#clear-tool').onclick=()=>{if(confirm('ล้างลายมือในหน้านี้? สามารถกดย้อนกลับได้'))current().ink.clear();};
  $('#paper-style').onchange=e=>{if(isLocked())return;current().paper=e.target.value;paintPaper(current().background,current().paper,image);change();};
  $('#page-prev').onclick=()=>{if(active>0){active--;sync();}};$('#page-next').onclick=()=>{if(active<pages.length-1){active++;sync();}};
  $('#page-add').onclick=()=>{if(isLocked()||pages.length>=20)return;add({paper:'grid',strokes:[]});active=pages.length-1;change();};
  $('#page-delete').onclick=()=>{if(isLocked()||pages.length===1||!confirm('ลบหน้านี้ถาวร? การลบหน้าไม่สามารถย้อนกลับได้'))return;const p=pages.splice(active,1)[0];p.ink.destroy();p.sheet.remove();active=Math.min(active,pages.length-1);change();};
  $('#zoom-in').onclick=()=>{zoom=Math.min(3,zoom+0.25);resize();};$('#zoom-out').onclick=()=>{zoom=Math.max(0.5,zoom-0.25);resize();};$('#zoom-fit').onclick=()=>{zoom=1;resize();};
  const editor=host.closest('.editor');
  $('#notebook-focus').onclick=()=>{editor.classList.toggle('notebook-focus');$('#notebook-focus').textContent=editor.classList.contains('notebook-focus')?'กลับหน้าห้อง':'ขยายพื้นที่เขียน';resize();};
  let drag=null;
  view.addEventListener('pointerdown',e=>{if(mode!=='hand'||e.pointerType==='touch')return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:view.scrollLeft,top:view.scrollTop};view.setPointerCapture(e.pointerId);e.preventDefault();});
  view.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId){view.scrollLeft=drag.left+drag.x-e.clientX;view.scrollTop=drag.top+drag.y-e.clientY;}});
  view.addEventListener('pointerup',()=>drag=null);view.addEventListener('pointercancel',()=>drag=null);
  const shortcut=e=>{if(e.key==='Escape'&&editor.classList.contains('notebook-focus')){$('#notebook-focus').click();return;}if(e.target.closest('input,textarea,select,dialog')||!(e.ctrlKey||e.metaKey))return;if(e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?current().ink.redo():current().ink.undo();}else if(e.key.toLowerCase()==='y'){e.preventDefault();current().ink.redo();}};
  document.addEventListener('keydown',shortcut);
  $('#download-page').onclick=()=>{
    if(current().paper==='worksheet'&&!image){toast('รอรูปโจทย์โหลดก่อนดาวน์โหลด',true);return;}
    const out=document.createElement('canvas');out.width=1600;out.height=960;const ctx=out.getContext('2d');ctx.scale(2,2);ctx.drawImage(current().background,0,0);ctx.drawImage(current().canvas,0,0);
    const pageNumber=active+1;out.toBlob(blob=>{if(!blob){toast('ดาวน์โหลดไม่สำเร็จ',true);return;}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`Fusco-worksheet-page-${pageNumber}.png`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
  };
  const observer=new ResizeObserver(resize);observer.observe(view);
  return {get pages(){return pages.map(p=>({paper:p.paper,strokes:p.ink.strokes}));},get strokes(){return pages[0].ink.strokes;},sync,
    destroy(){destroyed=true;observer.disconnect();document.removeEventListener('keydown',shortcut);pages.forEach(p=>p.ink.destroy());editor.classList.remove('notebook-focus');}
  };
}
