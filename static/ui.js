export const $ = (selector, root = document) => root.querySelector(selector);
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const paths = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  book: '<path d="M12 5c-4-3-8-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Zm0 0v15"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 5"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  bell: '<path d="M5 17h14l-2-4V9a5 5 0 0 0-10 0v4Zm5 3h4"/>',
  pen: '<path d="m4 16-1 5 5-1L21 7l-6-6Zm9-13 6 6"/>',
  erase: '<path d="m4 14 8-10a2 2 0 0 1 3 0l6 5-10 12H8l-5-4a2 2 0 0 1 1-3Zm3-4 9 8M10 21h11"/>',
  undo: '<path d="M9 4 3 10l6 6M3 10h10a7 7 0 0 1 7 7v3"/>',
  calculator: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 6h8M8 11h2m4 0h2m-8 4h2m4 0h2m-8 4h2m4 0h2"/>',
  game: '<path d="M7 7h10l4 12-5-3H8l-5 3Zm0 4h5m-2-2v5m6-3h1"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  qr: '<path d="M3 3h6v6H3zm12 0h6v6h-6zM3 15h6v6H3zm12 0h3v3h3v3h-6zm3-3h3M12 3v3m0 6h3M3 12h4"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  hand: '<path d="M8 12V5a2 2 0 0 1 4 0v7-9a2 2 0 0 1 4 0v9-6a2 2 0 0 1 4 0v10a6 6 0 0 1-11 3L3 12a2 2 0 0 1 3-2l2 2"/>',
  leaf: '<path d="M20 3C8 2 2 8 6 16s15 1 14-13ZM4 21l11-12"/>',
};
export const icon = name => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.book}</svg>`;
export const brand = `<a href="/" class="brand"><img src="/static/favicon.svg" alt="" width="34" height="34">Fusco Focus<span class="brand-dot">.</span></a>`;
export const duration = seconds => seconds < 60 ? `${Math.floor(seconds)} วิ` : `${Math.floor(seconds / 60)} นาที ${Math.floor(seconds % 60)} วิ`;
export const timeText = stamp => new Date(stamp * 1000).toLocaleTimeString('th-TH', {hour:'2-digit', minute:'2-digit', second:'2-digit'});
export const statuses = {visible:'อยู่หน้าเรียน', hidden:'ออกจากหน้าเรียน', offline:'ขาดการเชื่อมต่อ', ended:'จบคาบแล้ว'};
export const badge = status => `<span class="status status-${status}"><span class="dot"></span>${statuses[status]}</span>`;

export async function api(path, data) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(`/api${path}`, {method:data === undefined ? 'GET':'POST', credentials:'same-origin',
      headers:{'Content-Type':'application/json', 'X-Fusco-Focus':'1'}, body:data === undefined ? undefined : JSON.stringify(data), signal:controller.signal});
    const result = await response.json();
    if (!response.ok) { const error = new Error(result.error || 'ไม่สามารถทำรายการได้'); error.status = response.status; throw error; }
    return result;
  } finally { clearTimeout(timeout); }
}

let toastTimer;
export function toast(message, error = false) {
  const node = $('#toast');
  node.textContent = message; node.className = error ? 'show error':'show';
  clearTimeout(toastTimer); toastTimer = setTimeout(() => node.className = '', 5000);
}
export function modal(title, content, wide = false) {
  const dialog = $('#dialog');
  if (dialog.open) dialog.close();
  dialog.className = wide ? 'wide':'';
  dialog.innerHTML = `<header class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2><button class="icon-button" data-close aria-label="ปิดหน้าต่าง">${icon('close')}</button></header><div class="dialog-body">${content}</div>`;
  $('[data-close]', dialog).onclick = () => dialog.close();
  dialog.showModal();
  return dialog;
}
export function bindForm(form, fn) {
  form.addEventListener('submit', async event => {
    event.preventDefault(); const button = $('[type=submit]', form); button.disabled = true;
    try { await fn(Object.fromEntries(new FormData(form))); }
    catch (error) { toast(error.message || 'เชื่อมต่อไม่ได้ กรุณาลองอีกครั้ง', true); }
    finally { button.disabled = false; }
  });
}
export function empty(title, detail, symbol = 'book') {
  return `<div class="empty-state"><span class="empty-icon">${icon(symbol)}</span><h3>${esc(title)}</h3><p>${esc(detail)}</p></div>`;
}
export function shell(role, code, name, teacher) {
  const isTeacher = role === 'teacher';
  $('#app').innerHTML = `<div class="app-shell"><aside class="sidebar">${brand}<div class="workspace-label">YOUR LEARNING SPACE</div><nav aria-label="เมนูหลัก"><a class="nav-item active" href="/${role}/${code}">${icon(isTeacher?'grid':'book')}${isTeacher?'ภาพรวมห้องเรียน':'สมุดของฉัน'}</a><button class="nav-item" id="events-nav">${icon('clock')}ประวัติการออกจากหน้า</button>${isTeacher?`<button class="nav-item" id="share-nav">${icon('qr')}เชิญนักเรียน</button><a class="nav-item" href="/api/teacher/${code}/export">${icon('download')}ส่งออกประวัติ</a>`:`<button class="nav-item" id="calculator-nav">${icon('calculator')}เครื่องคิดเลข</button><button class="nav-item" id="game-nav">${icon('game')}ฝึกคิดเลข</button>`}</nav><div class="sidebar-note">${icon('leaf')}<strong>พื้นที่เล็ก ๆ<br>เพื่อการเรียนรู้ที่ดีขึ้น</strong><p>เรียน เขียน และเติบโต<br>ไปด้วยกันในทุกคาบ</p></div><div class="sidebar-footer"><span class="avatar">${esc((teacher || name).slice(0,1))}</span><div><strong>${esc(teacher || name)}</strong><small>${isTeacher?'พื้นที่สำหรับครู':'พื้นที่สำหรับนักเรียน'}</small></div></div></aside><div class="app-body"><header class="topbar"><span>ห้องเรียน <span class="slash">/</span> <strong>${esc(name)}</strong></span><div class="topbar-right"><span class="live-label" id="connection-label"><span class="dot"></span>กำลังเชื่อมต่อ</span><span class="room-chip">${esc(code)}</span></div></header><div id="connection-banner" role="status" hidden></div><main id="main" class="main-content"></main><footer class="app-footer"><span>FUSCO FOCUS</span><span>One classroom. A little more focus.</span></footer></div></div>`;
}
export function connection(ok, active = true) {
  const label = $('#connection-label'), banner = $('#connection-banner');
  if (!label) return;
  label.innerHTML = `<span class="dot"></span>${ok ? (active?'เชื่อมต่อแล้ว':'คาบเรียนจบแล้ว'):'การเชื่อมต่อขัดข้อง'}`;
  label.classList.toggle('disconnected', !ok);
  banner.hidden = ok;
  banner.textContent = 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ข้อมูลที่เห็นอาจไม่ใช่สถานะล่าสุด กำลังลองใหม่…';
}
