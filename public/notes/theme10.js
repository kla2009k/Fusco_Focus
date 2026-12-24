(() => {
  const apply=()=>{
    const dark=localStorage.noteNight==='1';
    document.documentElement.dataset.theme=dark?'dark':'light';
    document.body?.classList.toggle('night',dark);
    document.querySelectorAll('[data-switch]').forEach(el=>{
      el.setAttribute('aria-pressed',String(dark));el.title=dark?'เปลี่ยนเป็นโหมดสว่าง':'เปลี่ยนเป็นโหมดมืด';
      el.textContent=el.id==='theme'?(dark?'☀':'☾'):(dark?'☀  สว่าง':'☾  มืด');
    });
  };
  apply();
  addEventListener('DOMContentLoaded',apply);
  addEventListener('storage',apply);
  document.addEventListener('click',e=>{
    if(!e.target.closest('[data-switch]'))return;
    localStorage.noteNight=localStorage.noteNight==='1'?'0':'1';apply();
  });
})();
