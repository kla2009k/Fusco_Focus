import {$, api, bindForm, brand, esc, icon, modal, toast} from './ui.js';
import {startTeacher} from './teacher.js';
import {startStudent} from './student.js';

const [route, rawCode] = location.pathname.split('/').filter(Boolean);
const code = (rawCode || '').toUpperCase();
if(route==='classroom')window.addEventListener('hashchange',()=>location.reload());
async function start() {
  if(route==='classroom'&&location.hash==='#work'){
    const {classwork}=await import('./classwork.js');return classwork();
  }
  if (route === 'teacher' || route === 'student') {
    try { await (route === 'teacher' ? startTeacher(code) : startStudent(code)); return; }
    catch (error) { toast(error.status === 401 ? 'กรุณาเข้าห้องเรียนเพื่อใช้งานต่อ' : 'เชื่อมต่อห้องเรียนไม่ได้ กรุณาลองอีกครั้ง', true); }
  }
  landing(route === 'teacher' || location.hash === '#teacher' ? 'teacher' : 'student');
}
function landing(selected) {
  $('#app').innerHTML = `<div class="landing"><header class="landing-header">${brand}<a class="button small" href="/classroom#work">งานของฉัน</a><span class="pill">พื้นที่เรียนรู้ของทุกคน ${icon('leaf')}</span></header><main id="main" class="landing-main"><section class="landing-story"><div class="eyebrow"><span class="tiny-line"></span> YOUR CLASSROOM, CONNECTED</div><h1>อยู่กับบทเรียน<br>อยู่ด้วยกัน<span class="serif-accent">มากขึ้น.</span></h1><p class="landing-description">สมุดของนักเรียน ห้องเรียนของครู<br>รวมทุกการเรียนรู้ไว้ในพื้นที่เดียว</p><div class="feature-row"><span>${icon('pen')}เขียนและส่งงาน</span><span>${icon('eye')}เห็นสถานะห้องเรียน</span><span>${icon('people')}เรียนรู้ร่วมกัน</span></div><div class="notebook-preview" aria-label="ภาพตัวอย่างสมุดเรียน"><div class="preview-binding"></div><div class="preview-page"><div class="preview-top"><span>MY LEARNING NOTES</span><span>01 / 12</span></div><h2>วันนี้เราเรียนรู้อะไรบ้าง?</h2><div class="handwriting">small steps, big ideas.</div><div class="preview-line"></div><div class="preview-line short"></div><span class="paper-sticker">${icon('check')}พื้นที่สำหรับทุกความคิด</span><span class="preview-spark">✳</span></div><div class="floating-note">${icon('leaf')}เริ่มต้นคาบดี ๆ ไปด้วยกัน</div></div><div class="landing-footnote">ไม่ต้องติดตั้งแอป <span>·</span> เปิดได้ทั้งคอม แท็บเล็ต และมือถือ</div></section><section class="entry-card" aria-labelledby="entry-title"><div class="entry-heading"><span class="eyebrow">WELCOME TO FUSCO FOCUS</span><h2 id="entry-title">วันนี้คุณมาในบทบาทไหน?</h2><p>เลือกพื้นที่ของคุณ แล้วเริ่มคาบเรียนกันเลย</p></div><div class="role-tabs" role="group" aria-label="เลือกบทบาท"><button data-role="student">${icon('book')}สำหรับนักเรียน</button><button data-role="teacher">${icon('people')}สำหรับครู</button></div><div id="entry-form"></div><div class="entry-bottom">${icon('leaf')}ทุกคาบเรียน เริ่มต้นใหม่ได้เสมอ</div></section></main><footer class="landing-footer"><strong>Fusco Focus<span class="brand-dot">.</span></strong><span>พื้นที่เล็ก ๆ สำหรับการเรียนรู้ที่มีความหมาย</span><span>MADE FOR THE CLASSROOM</span></footer></div>`;
  document.querySelectorAll('[data-role]').forEach(button => button.onclick = () => selectRole(button.dataset.role));
  selectRole(selected);
}
function selectRole(role) {
  document.querySelectorAll('[data-role]').forEach(button => { button.classList.toggle('selected', button.dataset.role === role); button.setAttribute('aria-pressed', String(button.dataset.role === role)); });
  if (role === 'student') {
    $('#entry-form').innerHTML = `<form id="join-form"><label>รหัสห้องเรียน<input name="code" placeholder="เช่น FCS241" value="${esc(code)}" maxlength="6" pattern="[A-Za-z2-9]{6}" required class="code-input" autocomplete="off"></label><label>ชื่อที่แสดงในห้อง<input name="name" placeholder="ชื่อเล่น และเลขที่ของคุณ" maxlength="60" required autocomplete="nickname"></label><div class="disclosure">${icon('eye')}<div><strong>เรียนอย่างเข้าใจ เห็นสถานะอย่างโปร่งใส</strong><p>ระหว่างคาบ ครูเห็นสถานะหน้าเรียน รวมถึงการเปิด Note จากใบงาน เวลาที่ซ่อนหน้า และการเชื่อมต่อ หากซ่อนหน้าตั้งแต่ 10 วินาทีจะแจ้งเตือน จบคาบแล้วหยุดติดตาม ครูไม่เห็นแอปอื่นหรือหน้าจอของคุณ</p></div></div><label class="check-label"><input type="checkbox" name="consent" required aria-label="รับทราบการแสดงสถานะระหว่างคาบเรียน"><span>รับทราบการแสดงสถานะระหว่างคาบเรียน</span></label><button class="button primary full" type="submit">เข้าห้องเรียน${icon('arrow')}</button></form>`;
    bindForm($('#join-form'), async data => {
      const roomCode = data.code.trim().toUpperCase();
      const session = await api(`/student/${roomCode}/session`);
      if (session.authenticated) { location.href = `/student/${roomCode}`; return; }
      await api(`/rooms/${roomCode}/join`, {name:data.name, consent:data.consent === 'on'});
      location.href = `/student/${roomCode}`;
    });
  } else {
    $('#entry-form').innerHTML = `<form id="create-form"><label>ชื่อครู<input name="teacher" placeholder="เช่น ครูเมย์" maxlength="60" required autocomplete="name"></label><label>ชื่อห้องเรียน / วิชา<input name="name" placeholder="เช่น คณิตศาสตร์ · ม.4/1" maxlength="100" required></label><div class="teacher-promise"><span>${icon('qr')}สร้างห้อง แล้วแชร์ QR ให้นักเรียน</span><span>${icon('eye')}ดูสถานะและความคืบหน้าในห้องเดียว</span><span>${icon('book')}แจกใบงานและตรวจงานได้ทันที</span></div><button class="button primary full" type="submit">สร้างห้องเรียน${icon('plus')}</button></form><button class="text-button full" id="recover">มีห้องเรียนอยู่แล้ว? กลับเข้าห้องเดิม</button>`;
    bindForm($('#create-form'), async data => {
      const result = await api('/rooms', data);
      history.pushState({}, '', `/teacher/${result.code}`);
      await startTeacher(result.code);
      modal('เก็บกุญแจห้องเรียนของคุณ', `<p>ใช้กุญแจนี้เพื่อกลับเข้าหน้าครูจากอุปกรณ์อื่น เก็บไว้เป็นส่วนตัว และแชร์เฉพาะรหัสห้องให้นักเรียน</p><label>รหัสห้อง<input value="${esc(result.code)}" readonly></label><label>กุญแจครู<input id="teacher-key" value="${esc(result.key)}" readonly></label><p class="muted">กุญแจนี้แสดงเพียงครั้งเดียว หากลบข้อมูลเบราว์เซอร์ คุณจะต้องใช้กุญแจเพื่อกลับเข้าห้อง</p><button class="button primary full" id="key-done">เก็บแล้ว เริ่มสอนเลย</button>`);
      $('#key-done').onclick = () => $('#dialog').close();
    });
    $('#recover').onclick = () => {
      modal('กลับเข้าห้องเรียน', `<form id="recover-form"><label>รหัสห้องเรียน<input name="code" value="${esc(code)}" minlength="6" maxlength="6" required></label><label>กุญแจครู<input name="key" type="password" required autocomplete="off"></label><button class="button primary full" type="submit">เปิดห้องเรียน</button></form>`);
      bindForm($('#recover-form'), async data => { const c = data.code.trim().toUpperCase(); await api(`/rooms/${c}/recover`, {key:data.key}); location.href = `/teacher/${c}`; });
    };
  }
}
start();

// Never imply that an unverified classroom is durable.
async function discloseStorage(){
  const banner=document.createElement('div');
  banner.setAttribute('role','status');
  banner.style.cssText='padding:8px 16px;text-align:center;background:#fff1ca;color:#523609;font-size:14px';
  banner.textContent='กำลังตรวจพื้นที่เก็บข้อมูล • ใช้ข้อมูลสมมติเท่านั้น';
  document.body.prepend(banner);
  try{
    const response=await fetch('/api/health',{cache:'no-store'});
    const info=await response.json();
    if(!response.ok||info.status!=='ok')throw Error();
    if(info.ephemeralDemo){
      banner.textContent='ห้องสาธิต • ใช้ชื่อสมมติและงานตัวอย่างเท่านั้น ข้อมูลห้องอาจหายเมื่อเซิร์ฟเวอร์เริ่มใหม่ ดาวน์โหลดงานก่อนออก';
    }else banner.remove();
  }catch{banner.textContent='ตรวจพื้นที่เก็บข้อมูลไม่ได้ • อย่าใช้ข้อมูลจริง กรุณาสำรองงาน';}
}
discloseStorage();
