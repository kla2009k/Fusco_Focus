import {$, api, badge, bindForm, connection, duration, empty, esc, icon, modal, shell, timeText, toast} from './ui.js';
import {paintStrokes,paintPaper,loadWorksheet} from './ink.js';

export async function startTeacher(code) {
  let state = await api(`/teacher/${code}`), filter = 'all', search = '', lastSignature = '';
  const alerted = new Set(state.events.filter(e => e.duration >= 10).map(e => e.id));
  shell('teacher', code, state.room.name, state.room.teacher);
  $('#main').innerHTML = `<section class="page-heading"><div><div class="eyebrow">TEACHER WORKSPACE <span> / </span> LIVE CLASSROOM</div><h1>ห้องเรียนที่เห็นกันและกัน<span class="brand-dot">.</span></h1><p>ทุกความคืบหน้า ทุกการเรียนรู้ ดูแลได้จากตรงนี้</p></div><div class="page-actions"><button class="button" id="share-room">${icon('qr')}เชิญนักเรียน</button><button class="button primary" id="new-assignment">${icon('plus')}สร้างใบงาน</button></div></section><div id="ended"></div><section id="stats" class="stats" aria-label="สรุปห้องเรียน"></section><div class="teacher-grid"><section class="panel"><header class="panel-header"><div><h2>นักเรียนในห้อง <span id="student-count" class="muted"></span></h2><p>สถานะหน้าเรียนและความคืบหน้าล่าสุด</p></div><span class="live-label"><span class="dot"></span>อัปเดตทุก 2 วินาที</span></header><p class="muted">แจ้งเตือนเมื่อซ่อนหน้าเรียนตั้งแต่ 10 วินาที · ขาดสัญญาณเกิน 25 วินาทีแสดงแยก · สถานะหน้าเว็บไม่ใช่คะแนนความตั้งใจ</p><div class="class-tools"><div class="filter-buttons" role="group" aria-label="กรองนักเรียน"><button data-filter="all" class="selected">ทั้งหมด</button><button data-filter="hidden">ออกจากหน้า</button><button data-filter="offline">ขาดการเชื่อมต่อ</button><button data-filter="help">ขอให้ช่วย</button></div><input id="student-search" class="search-input" placeholder="ค้นหานักเรียน…" aria-label="ค้นหานักเรียน"></div><div id="student-cards" class="student-cards"></div><div class="panel-note">${icon('eye')} สถานะบอกการมองเห็นหน้าเว็บ ไม่ใช่ข้อสรุปว่านักเรียนไม่ตั้งใจเรียน</div></section><aside class="right-stack"><section class="panel invite-panel"><div class="panel-body"><span class="eyebrow">LET'S LEARN TOGETHER</span><h2>ชวนทุกคนเข้าห้อง</h2><p>ใช้รหัสนี้ หรือแชร์ QR ให้นักเรียน</p><div class="room-code">${esc(code)}</div><button class="button full" id="show-qr">${icon('qr')}เปิด QR ห้องเรียน</button></div></section><section class="panel"><header class="panel-header"><h2>ใบงานในคาบนี้</h2><button class="icon-button" id="add-mini" aria-label="เพิ่มใบงาน">${icon('plus')}</button></header><div class="panel-body" id="assignments-list"></div></section><section class="panel"><header class="panel-header"><h2>ความเคลื่อนไหว</h2>${icon('clock')}</header><div class="panel-body" id="activity-list"></div></section><button class="button danger full" id="end-lesson">จบคาบเรียน</button></aside></div>`;
  const share = () => {
    const url = `${location.origin}/join/${code}`;
    const local = ['localhost','127.0.0.1'].includes(location.hostname);
    modal('ชวนทุกคนเข้าห้องเรียน', `<div class="qr-layout"><p>${esc(state.room.name)}</p><img class="qr-image" src="/api/teacher/${code}/qr" alt="QR สำหรับเข้าห้องเรียน ${esc(code)}"><div class="share-code">${esc(code)}</div><label>ลิงก์สำหรับนักเรียน<input class="share-url" id="share-link" value="${esc(url)}" readonly></label><button class="button primary full" id="copy-link">คัดลอกลิงก์เข้าห้อง</button>${local?'<p class="qr-warning">ขณะนี้เปิดบนเครื่องนี้เท่านั้น QR จะใช้ข้ามอุปกรณ์ได้เมื่อเปิดผ่านที่อยู่ในเครือข่ายเดียวกันหรือเผยแพร่เว็บแล้ว</p>':''}</div>`);
    $('#copy-link').onclick = async () => { try { await navigator.clipboard.writeText(url); toast('คัดลอกลิงก์แล้ว'); } catch { $('#share-link').select(); toast('เลือกลิงก์แล้ว กดคัดลอกได้เลย'); } };
  };
  ['share-room','share-nav','show-qr'].forEach(id => $(`#${id}`).onclick = share);
  const createAssignment = () => {
    modal('สร้างใบงาน', `<form id="assignment-form"><label>ชื่อใบงาน<input name="title" placeholder="เช่น 01 · สมการเชิงเส้น" maxlength="100" required></label><label>คำชี้แจง / โจทย์<textarea name="instructions" placeholder="เขียนโจทย์และสิ่งที่อยากให้นักเรียนลองทำ…" maxlength="5000" required rows="5"></textarea></label><label>หัวข้อ<input name="topic" maxlength="80" placeholder="เช่น บทที่ 3 · ตรีโกณมิติ"></label><label>คะแนนเต็ม<input name="maxPoints" type="number" min="1" max="1000" value="10" required></label><label>กำหนดส่ง (เวลาเครื่องนี้)<input name="deadline" type="datetime-local"></label><small>เมื่อกำหนดเวลา นักเรียนยังส่งหลังจบคาบได้ งานเกินเวลาจะแสดงว่าส่งช้า</small><label>แนบ PDF หรือรูปโจทย์ (ไม่จำเป็น)<input type="file" id="assignment-file" accept="application/pdf,image/png,image/jpeg,image/webp"></label><p class="muted">PDF ไม่เกิน 20 MB เปิดใน Fusco Note ได้ทันที · รูปไม่เกิน 1 MB</p><button class="button primary full" type="submit">แจกใบงานให้นักเรียน${icon('arrow')}</button></form>`);
    bindForm($('#assignment-form'), async data => {
      data.dueAt=data.deadline?Math.floor(new Date(data.deadline).getTime()/1000):null;
      let image = ''; const file = $('#assignment-file').files[0];
      if(file && (file.type==='application/pdf'||/\.pdf$/i.test(file.name))){
        if(file.size>20000000)throw Error('PDF ต้องไม่เกิน 20 MB');
        const form=new FormData();
        form.set('title',data.title);form.set('instructions',data.instructions);form.set('pdf',file);form.set('topic',data.topic);form.set('maxPoints',data.maxPoints);form.set('dueAt',data.dueAt||'');
        const res=await fetch('/api/teacher/'+code+'/assignments',{method:'POST',body:form,headers:{'X-Fusco-Focus':'1'}});
        if(!res.ok)throw Error((await res.json()).error||'แจก PDF ไม่สำเร็จ');
        $('#dialog').close();toast('แจก PDF แล้ว');await refresh();return;
      }
      if (file) { if (file.size > 1_000_000) throw new Error('กรุณาเลือกรูปขนาดไม่เกิน 1 MB'); image = await new Promise((resolve,reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(file); }); }
      await api(`/teacher/${code}/assignments`, {...data, image}); $('#dialog').close(); toast('แจกใบงานแล้ว นักเรียนจะเห็นในห้องเรียน'); await refresh();
    });
  };
  ['new-assignment','add-mini'].forEach(id => $(`#${id}`).onclick = createAssignment);
  $('#events-nav').onclick = () => {
    modal('ประวัติการออกจากหน้าเรียน', `<p>แสดงเฉพาะข้อมูลหน้าเรียนที่ระบบได้รับ ช่วงขาดการเชื่อมต่อไม่ถูกนับต่อเป็นเวลาออกจากหน้า</p><div class="table-scroll"><table class="events-table"><thead><tr><th>นักเรียน</th><th>เวลาออก</th><th>ระยะเวลา</th><th>เหตุผลจากนักเรียน</th></tr></thead><tbody>${state.events.slice().reverse().map(e => `<tr><td>${esc(e.name)}</td><td>${timeText(e.start)}</td><td>${duration(e.duration)}${e.uncertain?'<br><small>การเชื่อมต่อขาดช่วง</small>':''}</td><td class="reason-cell">${esc(e.reason || 'ยังไม่ได้ระบุ')}</td></tr>`).join('')}</tbody></table>${state.events.length?'':empty('ยังไม่มีการออกจากหน้าเรียน','เหตุการณ์จะแสดงที่นี่เมื่อได้รับสถานะจากนักเรียน','clock')}</div><a class="button" href="/api/teacher/${code}/export">${icon('download')}ดาวน์โหลด CSV</a>`, true);
  };
  $('#end-lesson').onclick = () => {
    modal('จบคาบเรียนนี้?', '<p>ระบบจะหยุดติดตามสถานะและปิดการแก้ไข/ส่งงานของนักเรียน คุณยังเปิดดูงาน ตรวจงาน และส่งออกประวัติได้</p><button class="button danger full" id="confirm-end">ยืนยันจบคาบเรียน</button>');
    $('#confirm-end').onclick = async () => { try { await api(`/teacher/${code}/end`, {}); $('#dialog').close(); await refresh(); toast('จบคาบเรียนแล้ว หยุดติดตามสถานะ'); } catch(error) { toast(error.message,true); } };
  };
  document.querySelectorAll('[data-filter]').forEach(button => button.onclick = () => { filter = button.dataset.filter; document.querySelectorAll('[data-filter]').forEach(b => b.classList.toggle('selected', b === button)); renderStudents(); });
  $('#student-search').oninput = event => { search = event.target.value.toLowerCase(); renderStudents(); };
  $('#student-cards').onclick = event => { const button = event.target.closest('[data-student]'); if(button) review(button.dataset.student); };

  function renderStudents() {
    const students = state.students.filter(s => (!search || s.name.toLowerCase().includes(search)) && (filter === 'all' || (['hidden','offline'].includes(filter) && s.status === filter) || (filter === 'help' && s.help)));
    const focusedId = document.activeElement?.dataset.student;
    $('#student-cards').innerHTML = students.map(s => `<article class="student-card ${s.alert?'alert-card':''}"><div class="student-card-head"><span class="avatar">${esc(s.name.slice(0,1))}</span><div><strong>${esc(s.name)}</strong><small>อัปเดต ${timeText(s.lastSeen)}</small></div></div>${badge(s.status)}${s.help?`<span class="help-tag">${icon('hand')}ขอความช่วยเหลือ</span>`:''}<p class="student-page">${esc(s.page)}${s.status==='hidden'?` · ${duration(s.currentAway)}`:''}</p><div class="card-foot"><span>ส่งแล้ว ${s.submitted}/${state.assignments.length} ใบงาน</span><button data-student="${s.id}" aria-label="ดูงานของ ${esc(s.name)}">ดูงาน ${icon('arrow')}</button></div></article>`).join('') || empty(state.students.length?'ไม่พบนักเรียนที่ตรงกัน':'ห้องเรียนพร้อมแล้ว รอทุกคนเข้ามา','แชร์ QR หรือรหัสห้อง แล้วรายชื่อนักเรียนจะปรากฏที่นี่','people');
    if(focusedId) $(`[data-student="${focusedId}"]`)?.focus({preventScroll:true});
  }
  function render() {
    connection(true, state.room.active);
    $('#student-count').textContent = `(${state.students.length})`;
    $('#ended').innerHTML = state.room.active?'':'<div class="ended-banner">คาบเรียนจบแล้ว · หยุดติดตามสถานะ คุณยังตรวจงานและดูประวัติได้</div>';
    ['new-assignment','add-mini','end-lesson'].forEach(id => $(`#${id}`).disabled = !state.room.active);
    const values = [state.students.length, state.students.filter(s=>s.status==='visible').length, state.students.filter(s=>s.status==='hidden').length, state.students.filter(s=>s.status==='offline').length];
    const labels = ['นักเรียนทั้งหมด','อยู่หน้าเรียน','ออกจากหน้าเรียน','ขาดการเชื่อมต่อ'];
    const hints = ['พร้อมเรียนรู้ไปด้วยกัน','หน้าเว็บกำลังแสดงอยู่','แจ้งเตือนเมื่อเกิน 10 วินาที','ไม่มีสัญญาณเกิน 25 วินาที'];
    $('#stats').innerHTML = values.map((v,i)=>`<article class="stat-card ${i===1?'featured':''}"><div class="stat-top">${labels[i]}${icon(['people','eye','bell','clock'][i])}</div><div class="stat-value">${v}<small>คน</small></div><div class="stat-hint">${hints[i]}</div></article>`).join('');
    const signature = JSON.stringify([state.students,state.assignments]);
    if(signature !== lastSignature) { renderStudents(); lastSignature = signature; }
    $('#assignments-list').innerHTML = state.assignments.map((a,i)=>`<div class="assignment-mini">${icon('book')}<div><strong>${esc(a.title)}</strong><small>ใบงาน ${String(i+1).padStart(2,'0')} · ${esc(a.topic||"ไม่ระบุหัวข้อ")} · ${a.maxPoints||10} คะแนน</small><small>ส่งแล้ว ${a.submittedCount}/${state.students.length} · คืนแก้ ${a.returnedCount}</small><small>${a.dueAt?new Date(a.dueAt*1000).toLocaleString("th-TH"):"ไม่กำหนดวันส่ง"}</small></div></div>`).join('') || '<p class="muted">ยังไม่มีใบงาน เริ่มจากกด “สร้างใบงาน” เพื่อแจกงานแรกของคาบ</p>';
    const events = state.events.filter(e=>e.duration>=10).slice(-5).reverse();
    $('#activity-list').innerHTML = events.map(e=>`<div class="timeline-item"><div class="event-line"><strong>${esc(e.name)}</strong><time>${timeText(e.start)}</time></div><p>${e.end?'กลับมา / สิ้นสุดการบันทึก':'หน้าเรียนถูกซ่อน'} · ${duration(e.duration)}${e.uncertain?' · ข้อมูลขาดช่วง':''}</p>${e.reason?`<p>เหตุผล: ${esc(e.reason)}</p>`:''}</div>`).join('') || '<p class="muted">ยังไม่มีการออกจากหน้าเกิน 10 วินาที ทุกความเปลี่ยนแปลงจะแสดงที่นี่</p>';
    for(const event of events) { if(!alerted.has(event.id)) { alerted.add(event.id); toast(`${event.name} ออกจากหน้าเรียน ${duration(event.duration)}${event.uncertain?' · การเชื่อมต่อขาดช่วง':''}`); } }
  }
  async function review(sid) {
    if(!state.assignments.length) { toast('สร้างใบงานก่อนเพื่อเริ่มรับงานนักเรียน'); return; }
    const student = state.students.find(s=>s.id===sid);
    modal(`งานของ ${student.name}`, `<label>เลือกใบงาน<select id="review-assignment">${state.assignments.map(a=>`<option value="${a.id}">${esc(a.title)}</option>`).join('')}</select></label><div id="review-content"><p>กำลังเปิดงาน…</p></div>`, true);
    let requestId = 0;
    const load = async () => {
      const id = ++requestId, aid = $('#review-assignment').value;
      try {
        const result = await api(`/teacher/${code}/work/${sid}/${aid}`);
        if(id !== requestId || !$('#review-content')) return;
        const w = result.work, maximum=result.assignment.maxPoints||10;
        $('#review-content').innerHTML = !w ? empty('ยังไม่มีงานที่บันทึก','นักเรียนยังไม่ได้เริ่มเขียนใบงานนี้') : `<span class="status">${w.submittedAt?'ส่งงานแล้ว':'ฉบับร่าง · ยังไม่ได้ส่ง'}</span><p class="review-answer">${esc(w.text || '(ไม่มีคำตอบแบบพิมพ์)')}</p><div id="review-pages"></div>${w.submittedAt?`<form class="review-form" id="feedback-form"><label>ความคิดเห็นถึงนักเรียน<textarea name="feedback" maxlength="2000">${esc(w.feedback)}</textarea></label><label>คะแนน (เต็ม ${maximum})<input name="score" type="number" min="0" max="${maximum}" step="0.5" value="${w.score??''}"></label><button class="button primary" type="submit">บันทึกผลตรวจ</button><button id="return-edit" type="button" class="button">ส่งคืนให้แก้ไข</button></form>`:'<p class="muted">ตรวจและให้คะแนนได้เมื่อนักเรียนกดส่งงาน</p>'}`;
        if(w) {
          const pages=w.pages||[{paper:'grid',strokes:w.strokes}], host=$('#review-pages');
          const image=await loadWorksheet(result.assignment.image).catch(()=>null);
          if(id!==requestId||!host.isConnected)return;
          pages.forEach((page,index)=>{
            const label=document.createElement('p');label.textContent=`หน้า ${index+1} / ${pages.length}`;host.append(label);
            const canvas=document.createElement('canvas'),ink=document.createElement('canvas');
            canvas.width=ink.width=800;canvas.height=ink.height=480;canvas.className='review-canvas';canvas.setAttribute('aria-label',`ลายมือนักเรียน หน้า ${index+1}`);
            paintPaper(canvas,page.paper,image);paintStrokes(ink,page.strokes);canvas.getContext('2d').drawImage(ink,0,0);host.append(canvas);
          });
        }
        if(w?.pdfKey){
          const link=document.createElement('a');
          link.className='button';link.id='download-answer';
          link.href='/api/teacher/'+code+'/work/'+sid+'/'+aid+'/pdf';
          link.textContent='ดาวน์โหลด PDF · ครั้งที่ '+w.revision+(w.late?' · ส่งช้า':'');
          $('#review-content').prepend(link);
        }
        if(w?.submittedAt)$('#return-edit').onclick=async()=>{
          const feedback=$('#feedback-form textarea').value.trim();
          if(!feedback)return toast('เขียนจุดที่ต้องการให้แก้ก่อน',true);
          try{
            await api('/teacher/'+code+'/feedback/'+sid+'/'+aid,{feedback,revision:w.revision,returnForEdit:true});
            toast('ส่งคืนแล้ว นักเรียนแก้และส่งใหม่ได้');await load();
          }catch(err){toast(err.message,true);}
        };
        if(w?.submittedAt) bindForm($('#feedback-form'), async data => { await api(`/teacher/${code}/feedback/${sid}/${aid}`, {revision:w.revision,feedback:data.feedback,score:data.score===''?null:Number(data.score)}); toast('ส่งผลตรวจให้นักเรียนแล้ว'); });
      } catch(error) { toast(error.message,true); }
    };
    $('#review-assignment').onchange = load; await load();
  }
  let refreshing = false;
  async function refresh() {
    if(refreshing) return;
    refreshing = true;
    try { state = await api(`/teacher/${code}`); render(); } catch(error) { connection(false); } finally { refreshing = false; }
  }
  render(); setInterval(refresh, 2000);
}
