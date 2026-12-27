import {$, api, badge, bindForm, connection, duration, empty, esc, icon, modal, shell, timeText, toast} from './ui.js';
import {watcher} from './classwork.js';
import {notebookEditor} from './notebook-ui.js';
import {arithmeticGame, calculator} from './tools.js';

export async function startStudent(code) {
  let state=await api(`/student/${code}`), seq=state.me.seq, currentId=null, ink=null, version=0, dirty=false, saving=null, saveTimer, submitting=false, tool=null;
  let assignmentSignature='', contentKey='', openingId=null;
  shell('student',code,state.room.name,state.me.name);
  $('#main').innerHTML=`<section class="page-heading"><div><div class="eyebrow">STUDENT WORKSPACE / MY NOTEBOOK</div><h1>วันนี้ มาเรียนรู้ด้วยกัน<span class="brand-dot">.</span></h1><p>${esc(state.me.name)} · ${esc(state.room.name)}</p></div><div class="page-actions"><a class="button" href="/classroom#work">งานของฉัน</a><button class="button" id="notify-class"></button><button class="button" id="calculator-button">${icon('calculator')}เครื่องคิดเลข</button><button class="button lime" id="help-button">${icon('hand')}ขอให้ครูช่วย</button></div></section><div id="ended"></div><div class="student-layout"><section><div class="student-welcome">${icon('leaf')}<div><h2>พื้นที่ของทุกความคิด และทุกคำตอบ</h2><p>เลือกใบงาน เขียนในแบบของคุณ แล้วส่งให้ครูได้เลย</p></div></div><div class="assignment-tabs" id="assignment-tabs" aria-label="ใบงานในห้อง"></div><div id="editor-host"></div><div id="feedback"></div></section><aside class="right-stack"><section class="panel focus-panel"><div class="panel-body"><div class="focus-symbol">${icon('eye')}</div><h2>สถานะของฉัน</h2><p>คุณเห็นข้อมูลเดียวกับที่ครูเห็น<br>ระหว่างคาบเรียนนี้</p><div id="my-status"></div><dl class="focus-details" id="focus-details"></dl><p class="mini-help">การเปิดหน้าเรียนไม่ได้ยืนยันความตั้งใจ ระบบไม่เห็นหน้าจอหรือแอปอื่นของคุณ</p></div></section><section class="panel"><header class="panel-header"><h2>บันทึกระหว่างคาบ</h2>${icon('clock')}</header><div class="panel-body" id="my-events"></div><div class="panel-note">ออกไปดูข้อมูลประกอบ? ระบุเหตุผลให้ครูเข้าใจได้</div></section><section class="panel"><div class="panel-body"><h3>พักคิด แล้วลองคิดเลข</h3><p class="mini-help">โจทย์สั้น ๆ 5 ข้อ สำหรับฝึกสมองในห้องเรียน</p><button class="button full" id="game-button">${icon('game')}เริ่มฝึกคิดเลข</button></div></section></aside></div>`;
  const path = suffix=>`/student/${code}${suffix}`;
  const checkAlerts=watcher(code,state);
  let notePanel=null;
  function openNote(hash){
    if(notePanel)return;
    const panel=document.createElement('dialog');
    panel.className='lesson-note';
    panel.innerHTML='<header><button type="button" class="button small">← กลับห้องเรียน</button><span>สมุดในเครื่อง · ยังไม่ส่งให้ครู</span></header><iframe title="Fusco Note"></iframe>';
    const frame=panel.querySelector('iframe');
    const assignmentID=currentId;
    const send=document.createElement('button');
    send.id='send-note';send.type='button';send.className='button primary small';
    send.textContent='ส่ง PDF ให้ครู';send.disabled=true;
    if(hash.startsWith('lesson='))panel.querySelector('header').append(send);
    let pending=null;
    send.onclick=async()=>{
      if(!confirm(pending?'ลองส่งไฟล์เดิมอีกครั้ง โดยไม่รวมการแก้ไขใหม่?':'ส่งสำเนา PDF ทุกหน้า ณ ตอนนี้ให้ครู? การแก้หลังจากนี้จะไม่ส่งเพิ่ม สมุดอื่นไม่ถูกส่ง'))return;
      send.disabled=true;submitting=true;
      const status=panel.querySelector('span');
      status.textContent='กำลังเตรียม PDF…';
      try{
        if(!pending){
          await save(false);
          if(dirty)throw Error('บันทึกคำตอบไม่สำเร็จ กรุณาลองอีกครั้ง');
          const pdf=await frame.contentWindow.lessonAnswer();
          if(!pdf||pdf.size>20000000)throw Error('PDF ใหญ่เกิน 20 MB');
          pending={pdf,revision:state.works[assignmentID]?.revision||0,
            id:Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')};
        }
        const form=new FormData();
        form.set('pdf',pending.pdf,'answer.pdf');
        form.set('revision',pending.revision);
        form.set('requestId',pending.id);
        const response=await fetch('/api/student/'+code+'/work/'+assignmentID+'/pdf',{method:'POST',headers:{'X-Fusco-Focus':'1'},body:form});
        const result=await response.json();
        if(!response.ok){
          if(response.status>=400&&response.status<500)pending=null;
          throw Error(result.error);
        }
        pending=null;
        status.textContent='ครูได้รับ PDF แล้ว · ครั้งที่ '+result.revision+' · ใบรับ '+result.receipt.id.slice(-8);
        send.textContent='ส่งแล้ว';await refresh().catch(()=>connection(false));
      }catch(error){status.textContent=pending?'ยังไม่ยืนยัน • ลองส่งไฟล์เดิม หรือเปิดห้องใหม่เพื่อตรวจใบรับ':error.message;
        send.textContent=pending?'ลองส่งไฟล์เดิม':'ส่ง PDF ให้ครู';send.disabled=false;}
      finally{submitting=false;updateControls();}
    };
    frame.src='/notes/#'+hash;
    panel.querySelector('span').textContent='กำลังเปิดสมุด…';
    frame.onload=()=>{
      const status=panel.querySelector('span');
      const doc=frame.contentDocument;
      if(!doc)return;
      const check=()=>{
        const share=doc.getElementById('share');
        if(!panel.isConnected)return;
        if(share && !share.disabled && !doc.querySelector('main').hidden){
          const sent=state.works[assignmentID]?.submittedAt;
          status.textContent=sent?'ส่งแล้ว · การแก้เพิ่มอยู่ในเครื่อง':'สมุดในเครื่อง · ยังไม่ส่งให้ครู';
          send.disabled=!!sent||!accepting();
          return;
        }
        if(doc.getElementById('status')?.textContent.includes('ไม่ได้')){
          status.textContent='เปิดสมุดไม่ได้ · กลับห้องเพื่อลองใหม่';return;
        }
        setTimeout(check,350);
      };
      check();
    };
    const close=async()=>{
      if(submitting)return;
      const win=frame.contentWindow;
      if(win?.finishLesson && !(await win.finishLesson()))return;
      panel.close();panel.remove();notePanel=null;beat();refresh();
    };
    panel.querySelector('button').onclick=close;
    panel.oncancel=e=>{e.preventDefault();close();};
    document.body.append(panel);notePanel=panel;panel.showModal();beat();
  }
  function pageName(){return notePanel?'Fusco Note · ใบงานในคาบ':tool || (currentId ? `ใบงาน: ${state.assignments.find(a=>a.id===currentId)?.title || 'สมุดของฉัน'}` : 'หน้าห้องเรียน');}
  function beat(beacon=false) {
    if(!state.room.active)return;
    const payload={visible:document.visibilityState==='visible',seq:++seq,page:pageName().slice(0,120)};
    if(beacon){
      const queued=navigator.sendBeacon(`/api${path('/presence')}`,new Blob([JSON.stringify(payload)],{type:'application/json'}));
      if(queued)return;
    }
    api(path('/presence'),payload).catch(()=>connection(false));
  }
  const openTool=(name,fn)=>{tool=name;fn();beat();};
  ['calculator-nav','calculator-button'].forEach(id=>$(`#${id}`).onclick=()=>openTool('เครื่องคิดเลข',calculator));
  ['game-nav','game-button'].forEach(id=>$(`#${id}`).onclick=()=>openTool('ฝึกคิดเลข',arithmeticGame));
  $('#dialog').addEventListener('close',()=>{if(tool){tool=null;beat();}});
  $('#help-button').onclick=async()=>{try{await api(path('/help'),{help:!state.me.help});await refresh();toast(state.me.help?'ส่งคำขอให้ครูแล้ว':'ยกเลิกคำขอแล้ว');}catch(error){toast(error.message,true);}};
  $('#events-nav').onclick=()=>showEvents();
  $('#my-events').onclick=event=>{const button=event.target.closest('[data-reason]');if(button)explain(button.dataset.reason);};
  $('#assignment-tabs').onclick=async event=>{const button=event.target.closest('[data-assignment]');if(button&&button.dataset.assignment!==currentId){await save(false);if(dirty){toast('ยังบันทึกใบงานเดิมไม่สำเร็จ กรุณาลองอีกครั้ง',true);return;}openAssignment(button.dataset.assignment);}};
  function showEvents(){modal('ประวัติของฉัน',state.events.length?state.events.slice().reverse().map(e=>`<article class="timeline-item"><div class="event-line"><strong>หน้าเรียนถูกซ่อน · ${duration(e.duration)}</strong><time>${timeText(e.start)}</time></div><p>${e.uncertain?'การเชื่อมต่อขาดช่วง ไม่นับเวลาหลังจากนั้น':'ระบบบันทึกเฉพาะสถานะหน้าเว็บ'}</p><p>เหตุผล: ${esc(e.reason||'ยังไม่ได้ระบุ')}</p><button class="text-button" data-explain="${e.id}">ระบุ / แก้ไขเหตุผล</button></article>`).join(''):empty('ยังไม่มีเหตุการณ์','ประวัติการออกจากหน้าเรียนจะแสดงที่นี่','clock'));document.querySelectorAll('[data-explain]').forEach(b=>b.onclick=()=>explain(b.dataset.explain));}
  function explain(id){
    const event=state.events.find(e=>e.id===id);
    modal('บอกเหตุผลให้ครูเข้าใจ',`<p>ออกจากหน้าเมื่อ ${timeText(event.start)} · ${duration(event.duration)}${event.uncertain?' · การเชื่อมต่อขาดช่วง':''}</p><form id="reason-form"><label>เหตุผลที่ออกจากหน้าเรียน<textarea name="reason" maxlength="300" placeholder="เช่น เปิดเอกสารประกอบที่ครูให้มา" required>${esc(event.reason)}</textarea></label><button class="button primary full" type="submit">ส่งเหตุผลให้ครู</button></form>`);
    bindForm($('#reason-form'),async data=>{await api(path(`/reason/${id}`),data);$('#dialog').close();await refresh();toast('บันทึกเหตุผลแล้ว');});
  }
  const draftKey=()=>`fusco-draft:${code}:${state.me.id}:${currentId}`;
  function setSave(text,error=false){const el=$('#save-status');if(el){el.textContent=text;el.classList.toggle('error',error);}}
  const accepting=()=>state.room.active||!!state.assignments.find(a=>a.id===currentId)?.dueAt||!!state.works[currentId]?.returnedAt;
  const locked=()=>!accepting()||!!state.works[currentId]?.submittedAt||submitting;
  const content=()=>({text:$('#answer-text')?.value||'',strokes:ink?.strokes||[],pages:ink?.pages||[{paper:'grid',strokes:[]}]});
  function preserveDraft(){if(!currentId||!dirty)return;try{localStorage.setItem(draftKey(),JSON.stringify(content()));}catch{setSave('พื้นที่สำรองเต็ม กรุณาบันทึกงาน',true);}}
  function changed(){if(locked())return;dirty=true;version++;preserveDraft();setSave('ยังไม่ได้บันทึก');clearTimeout(saveTimer);saveTimer=setTimeout(()=>save(false),800);}
  async function save(submit=false){
    clearTimeout(saveTimer);
    if(saving){await saving;if(submit)return save(true);if(dirty)return save(false);return;}
    if(!currentId||!accepting()||state.works[currentId]?.submittedAt||(!dirty&&!submit))return;
    const capturedVersion=version, aid=currentId, key=draftKey(), payload=content();
    setSave(submit?'กำลังส่งงาน…':'กำลังบันทึก…');
    saving=(async()=>{
      try{
        const result=await api(path(`/work/${aid}`),{...payload,submit});
        state.works[aid]=result.work;
        if(version===capturedVersion){dirty=false;try{localStorage.removeItem(key);}catch{}}
        setSave(dirty?'มีการแก้ไขใหม่':'บันทึกแล้ว');
        if(submit){toast('ส่งงานให้ครูแล้ว');updateControls();renderFeedback();}
      }catch(error){setSave('ยังไม่บันทึก · ลองอีกครั้ง',true);preserveDraft();if(submit)toast(error.message||'ส่งงานไม่สำเร็จ',true);}
    })();
    await saving;saving=null;
  }
  async function openAssignment(aid){
    if(openingId===aid)return;
    openingId=aid;
    const next=state.assignments.find(a=>a.id===aid);
    if(next.image===undefined){
      try {
        const result=await api(path(`/assignment/${aid}`));
        if(openingId!==aid)return;
        const index=state.assignments.findIndex(a=>a.id===aid);
        state.assignments[index]=result.assignment;
        if(result.work)state.works[aid]=result.work;
      } catch(error) { toast('เปิดใบงานไม่สำเร็จ กรุณาลองอีกครั้ง',true);return; }
      finally { if(openingId===aid)openingId=null; }
    }
    else openingId=null;
    ink?.destroy();currentId=aid;version=0;dirty=false;contentKey='';
    const assignment=state.assignments.find(a=>a.id===aid), remote=state.works[aid];
    let work=remote||{text:'',strokes:[]};
    try{const draft=JSON.parse(localStorage.getItem(draftKey())||'null');if(draft&&typeof draft.text==='string'&&Array.isArray(draft.strokes)&&!remote?.submittedAt&&state.room.active){work=draft;dirty=true;toast('กู้คืนฉบับร่างที่ยังไม่ได้บันทึกแล้ว');}}catch{/* Ignore invalid local draft; the server copy remains available. */}
    $('#editor-host').innerHTML=`<article class="editor"><header class="editor-top"><h2>${esc(assignment.title)}</h2><span class="save-indicator" id="save-status" role="status">${dirty?'กู้คืนฉบับร่างแล้ว':'บันทึกแล้ว'}</span></header><div class="paper"><div class="paper-number">WORKSHEET ${String(state.assignments.indexOf(assignment)+1).padStart(2,'0')} / FUSCO FOCUS</div><h3>ลองคิด ลองเขียน ในแบบของคุณ</h3><p class="instructions">${esc(assignment.instructions)}</p>${assignment.image?`<img class="assignment-image" src="${esc(assignment.image)}" alt="รูปโจทย์ประกอบใบงาน">`:''}<label class="answer-label" for="answer-text">คำตอบและวิธีทำ</label><textarea id="answer-text" class="answer-text" aria-label="พิมพ์คำตอบของคุณ" maxlength="15000" placeholder="เริ่มพิมพ์ความคิดของคุณตรงนี้…">${esc(work.text)}</textarea></div><div id="notebook-host"></div><footer class="editor-bottom"><p>ฉบับร่างบันทึกอัตโนมัติ · ส่งแล้วแก้ไขไม่ได้</p><div class="page-actions"><button class="button small" id="save-manual">บันทึกตอนนี้</button><button class="button primary" id="submit-work">ส่งงานให้ครู ${icon('arrow')}</button></div></footer></article>`;
    ink=notebookEditor($('#notebook-host'),work,assignment,changed,locked);
    $('#answer-text').oninput=changed;
    $('#save-manual').onclick=()=>save(false);
    $('#submit-work').onclick=async()=>{if(locked())return;submitting=true;updateControls();await save(true);submitting=false;updateControls();};
    if(assignment.pdfSize){
      const banner=document.createElement('section');
      banner.className='lesson-file';
      banner.innerHTML='<button class="button primary" type="button" id="open-note">เปิด PDF ใน Fusco Note ↗</button><small>เก็บสำเนาในเครื่องส่วนตัว · เปิดซ้ำเพื่อเขียนต่อ · กดส่ง PDF ในสมุดเมื่อทำเสร็จ</small>';
      banner.querySelector('button').onclick=()=>openNote('lesson='+code+'/'+aid);
      $('#editor-host .instructions').after(banner);
    }
    const copy=document.createElement('button');
    copy.type='button';copy.id='collect';copy.className='button small';
    copy.textContent=assignment.pdfSize?'เก็บคำตอบจากห้องแยกเล่ม':'เก็บลงสมุดส่วนตัว';
    $('#save-manual').before(copy);
    copy.onclick=async()=>{
      if(!confirm('บันทึกสำเนาโจทย์ คำตอบ และผลตรวจไว้ในเบราว์เซอร์นี้เพื่อทบทวน? ใช้บนเครื่องส่วนตัวเท่านั้น สำเนาจะไม่ส่งกลับให้ครู'))return;
      copy.disabled=true;
      try{
        const result=state.works[aid];
        const snapshot=structuredClone({...content(),title:assignment.title,instructions:assignment.instructions,
          image:assignment.image,maxPoints:assignment.maxPoints||10,feedback:result?.feedback,score:result?.score,subject:state.room.name});
        const {collect}=await import('./collect.js');
        const book=await collect(snapshot);
        const link=document.createElement('a');
        link.className='button small';link.href='/notes/#book='+book;
        link.textContent='เปิดสำเนาในสมุด ↗';link.onclick=e=>{e.preventDefault();openNote('book='+book);};
        copy.parentElement?.querySelector('[data-last-copy]')?.remove();
        link.dataset.lastCopy='1';
        copy.after(link);
        copy.textContent='เก็บสำเนาใหม่';
        copy.disabled=false;
        toast('เก็บลงคลังในเครื่องแล้ว • การส่งงานให้ครูยังต้องกดส่งแยก');
      }catch{copy.disabled=false;toast('เก็บสำเนาไม่สำเร็จ ตรวจพื้นที่และการเชื่อมต่อ แล้วลองใหม่',true);}
    };
    updateControls();renderTabs();renderFeedback();beat();if(dirty)saveTimer=setTimeout(()=>save(false),800);
  }
  function updateControls(){
    if(!currentId)return;
    const submitted=!!state.works[currentId]?.submittedAt;
    $('#answer-text').readOnly=locked();
    ink?.sync();
    $('#submit-work').hidden=!!state.assignments.find(a=>a.id===currentId)?.pdfSize;
    $('#submit-work').disabled=locked();$('#submit-work').textContent=submitted?'ส่งงานแล้ว':!accepting()?'คาบเรียนจบแล้ว':submitting?'กำลังส่งงาน…':'ส่งงานให้ครู';
    $('#save-manual').disabled=locked();
  }
  function renderTabs(){
    const label=a=>{
      const w=state.works[a.id];
      if(w?.returnedAt)return 'แก้ไขแล้วส่งใหม่';
      if(w?.submittedAt)return w.reviewedAt?'ตรวจแล้ว':w.late?'ส่งช้า':'ส่งแล้ว';
      if(!a.dueAt)return 'ยังไม่ส่ง';
      return (state.serverTime>=a.dueAt?'เลยกำหนด · ':'ส่ง ')+new Date(a.dueAt*1000).toLocaleString('th-TH',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
    };
    const signature=JSON.stringify([state.assignments.map(a=>[a.id,label(a)]),currentId]);if(signature===assignmentSignature)return;assignmentSignature=signature;
    $('#assignment-tabs').innerHTML=state.assignments.map(a=>`<button class="assignment-tab ${a.id===currentId?'active':''}" data-assignment="${a.id}" aria-pressed="${a.id===currentId}">${icon('book')}<span>${esc(a.title)}<small class="due-line">${esc(a.topic||'')} · ${esc(label(a))}</small></span></button>`).join('');
  }
  function renderFeedback(){
    const work=state.works[currentId], key=JSON.stringify([currentId,work?.feedback,work?.score,work?.returnedAt,work?.receipt?.id]);if(key===contentKey)return;contentKey=key;
    $('#feedback').innerHTML=work&&(work.feedback||work.score!==null)?`<section class="feedback-box"><h3>${icon('check')}${work.returnedAt?'ครูส่งคืนให้แก้ไข':'ความคิดเห็นจากครู'} ${work.score!==null?`· ${work.score}/${state.assignments.find(a=>a.id===currentId)?.maxPoints||10}`:''}</h3><p>${esc(work.feedback||'ครูให้คะแนนงานนี้แล้ว')}</p></section>`:'';
    if(work?.receipt){
      const receipt=work.receipt;
      const link=document.createElement('a');
      link.className='button';
      link.href='/api/student/'+encodeURIComponent(code)+'/work/'+encodeURIComponent(currentId)+'/pdf';
      link.textContent='ดาวน์โหลดฉบับที่ส่ง #'+receipt.revision+' · ใบรับ '+receipt.id.slice(-8)+' · '+new Date(receipt.receivedAt*1000).toLocaleString('th-TH');
      $('#feedback').append(link);
    }
  }
  function render(){
    connection(true,state.room.active);seq=Math.max(seq,state.me.seq);
    $('#ended').innerHTML=state.room.active?'':'<div class="ended-banner">คาบเรียนจบแล้ว · หยุดติดตามสถานะ งานที่มีกำหนดส่งหรือครูคืนให้แก้ยังส่งได้</div>';
    $('#my-status').innerHTML=badge(state.me.status);
    $('#focus-details').innerHTML=`<div><dt>ออกจากหน้าเกิน 10 วิ</dt><dd>${state.me.awayCount} ครั้ง</dd></div><div><dt>เวลาที่บันทึกได้</dt><dd>${duration(state.me.awaySeconds)}</dd></div><div><dt>ส่งใบงานแล้ว</dt><dd>${state.me.submitted}/${state.assignments.length}</dd></div>`;
    $('#help-button').innerHTML=`${icon('hand')}${state.me.help?'ยกเลิกขอความช่วยเหลือ':'ขอให้ครูช่วย'}`;$('#help-button').disabled=!state.room.active;
    $('#my-events').innerHTML=state.events.slice(-3).reverse().map(e=>`<article class="timeline-item"><div class="event-line"><strong>ออกจากหน้าเรียน</strong><time>${timeText(e.start)}</time></div><p>${duration(e.duration)}${e.uncertain?' · การเชื่อมต่อขาดช่วง':''}</p>${e.reason?`<p>${esc(e.reason)}</p>`:''}<button class="text-button" data-reason="${e.id}">${e.reason?'แก้ไขเหตุผล':'ระบุเหตุผล'}</button></article>`).join('')||'<p class="muted">ยังไม่มีการออกจากหน้าเรียน<br>มาเริ่มใบงานแรกกันเลย</p>';
    if(!currentId&&state.assignments.length)openAssignment((state.assignments.find(a=>'#task='+a.id===location.hash)||state.assignments[0]).id);
    else if(!currentId)$('#editor-host').innerHTML=`<div class="panel">${empty('สมุดพร้อมแล้ว รอใบงานจากครู','เมื่อครูแจกใบงาน คุณจะพิมพ์หรือเขียนด้วยปากกาในพื้นที่นี้ได้')}</div>`;
    renderTabs();updateControls();renderFeedback();
  }
  let refreshing=false;
  async function refresh(){
    if(refreshing)return;refreshing=true;
    try{
      const next=await api(path('?light=1'));
      next.assignments=next.assignments.map(a=>({...state.assignments.find(old=>old.id===a.id),...a}));
      for(const [id,w] of Object.entries(next.works))next.works[id]={...state.works[id],...w};
      // Do not replace a newer local acknowledgement with a poll begun earlier.
      for(const [id,w] of Object.entries(state.works)){if(w.updatedAt>(next.works[id]?.updatedAt||0))next.works[id]=w;}
      state=next;render();checkAlerts(state);
    }catch(error){connection(false);}finally{refreshing=false;}
  }
  document.addEventListener('visibilitychange',()=>{beat(document.visibilityState==='hidden');if(document.visibilityState==='hidden')preserveDraft();else refresh();});
  window.addEventListener('pagehide',()=>{preserveDraft();if(state.room.active){const payload={visible:false,seq:++seq,page:pageName().slice(0,120)};navigator.sendBeacon(`/api${path('/presence')}`,new Blob([JSON.stringify(payload)],{type:'application/json'}));}});
  window.addEventListener('online',()=>{beat();refresh();if(dirty)save(false);});
  window.addEventListener('offline',()=>connection(false));
  window.addEventListener('beforeunload',event=>{if(dirty){preserveDraft();event.preventDefault();event.returnValue='';}});
  render();beat();setInterval(()=>beat(),5000);setInterval(refresh,2000);
}
