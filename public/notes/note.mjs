import { smart, vectorExport, tiled } from "./studio.mjs";
import { icons } from "./ui3.mjs";
import { getStroke } from "./v/index.mjs";
import * as pdf from "./v/pdf.min.mjs";
pdf.GlobalWorkerOptions.workerSrc = "/notes/v/pdf.worker.min.mjs";
const $ = (s) => document.querySelector(s),
  el = (id) => $("#" + id),
  on = (id, f) => (el(id).onclick = f),
  msg = (t) => (el("status").textContent = t),
  id = () => crypto.randomUUID();
const labDest = null;
el("roomLink").hidden = !labDest;
if (labDest) el("back5").textContent = "← ห้องเรียน · " + labDest.caption;
const db = new Dexie(labDest ? "FuscoDemo5-"+labDest.uid : "FuscoPersonal2");
db.version(1).stores({
  books: "id,updated",
  versions: "++key,book",
  files: "id",
});
const F = window.fabric,
  C = new F.Canvas("ink", {
    preserveObjectStacking: true,
    enableRetinaScaling: false,
  }),
  live = el("live"),
  ctx = live.getContext("2d"),
  scroll = el("scroll"),
  lens = el("lens"),
  ref = el("ref");
const blank = (wide = false) => ({
  id: id(),
  w: wide ? 1123 : 794,
  h: wide ? 794 : 1123,
  paper: "grid",
  objects: [],
});
let B = null,
  P,
  z = 1,
  mode = "ปากกา",
  undo = [],
  redo = [],
  loading = false,
  serial = 0,
  refIndex = 0,
  tabs = new Map(),
  clip,
  anchor = [160, 200],
  lastSave = Promise.resolve(),
  docs = new Map(),
  rev = 0;
const button = (p, label, f) => {
  const e = document.createElement("button");
  e.textContent = label;
  e.onclick = f;
  p.append(e);
  return e;
};
function download(data, name) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(data);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function pick(accept, fn) {
  let e = el("file");
  e.value = "";
  e.accept = accept;
  e.onchange = () => {
    if (e.files[0]) fn(e.files[0]);
  };
  e.click();
}
window.onunhandledrejection = (e) => {
  console.error(e.reason);
  msg("ผิดพลาด · " + e.reason.message);
};
const rescue=el("rescue");
rescue.querySelector("button").onclick=()=>el("backup").click();
let pendingCommits=0;
window.addEventListener("beforeunload",e=>{
  if(pendingCommits||!rescue.hidden){ e.preventDefault();e.returnValue=true; }
});
async function commitRevision(snapshot,expected){
  await db.transaction("rw",db.books,async()=>{
    const current=await db.books.get(snapshot.id);
    if(!current||(current.revision??0)!==expected)throw Error("version-conflict");
    snapshot.revision=expected+1;
    await db.books.put(snapshot);
  });
}
async function editCover(b){
  try{await commitRevision(structuredClone(b),b.revision??0)}
  catch{alert("ยังไม่ได้แก้ปกหรือชื่อ กรุณาตรวจพื้นที่ว่างและเปิดสมุดฉบับล่าสุดอีกครั้ง")}
}
function save(){
  if(!B)return Promise.resolve(false);
  B.updated=Date.now();
  const owner=B,snapshot=structuredClone(B), n=++rev;
  pendingCommits++;
  msg("กำลังบันทึก…");
  lastSave=lastSave.then(async()=>{
    const expected=owner.revision??0;
    await commitRevision(snapshot,expected);
    owner.revision=expected+1;
    if(n===rev){rescue.hidden=true; msg("✓ ในเครื่อง")}
    return true;
  }).catch(e=>{
    rescue.querySelector("strong").textContent=e.message.includes("version-conflict")
      ?"มีฉบับใหม่กว่า • หยุดเขียนทับแล้ว":"บันทึกไม่สำเร็จ • ตรวจพื้นที่ว่าง";
    rescue.hidden=false;
    msg("ยังไม่บันทึก");
    return false;
  }).finally(()=>pendingCommits--);
  return lastSave;
}



async function checkpoint() {
  if (!B) return;
  const b = structuredClone(B);
  await db.versions.add({ book: b.id, time: Date.now(), b });
  let keys = await db.versions.where("book").equals(b.id).primaryKeys();
  if (keys.length > 10) await db.versions.bulkDelete(keys.slice(0, -10));
}
const paths={book:'M3 4h7l2 2 2-2h7v16h-7l-2 1-2-1H3zM12 6v15',room:'M2 8l10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 8v9',star:'M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z',search:'M17 17l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',plus:'M12 4v16M4 12h16',back:'M15 5l-7 7 7 7',moon:'M21 15A9 9 0 0 1 9 3a9 9 0 1 0 12 12z',pen:'M3 21l2-6L17 3q4-2 4 4L9 19zM14 6l4 4M5 15l4 4',mark:'M5 16l-2 5 5-2M5 16l4 4 5-5-4-4zM10 11l8-9 5 5-9 8M12 22h10',erase:'M3 14L14 3q1-1 2 0l6 6-12 12H8l-5-5zM8 9l8 8M9 21h12',hand:'M6 12V6a1.5 1.5 0 0 1 3 0v5-8a1.5 1.5 0 0 1 3 0v8-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v9q0 7-6 7H9l-7-9q0-3 4 0z',undo:'M9 5L3 11l6 6M3 11h12q6 0 6 8',redo:'M15 5l6 6-6 6M21 11H9q-6 0-6 8',minus:'M4 12h16',down:'M12 3v13m-5-5 5 5 5-5M3 17v4h18v-4'}
const ic=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
function art(j){let k=j%6
return '<svg viewBox="0 0 180 235" fill="none" preserveAspectRatio="none">'+Array.from({length:16},(_,i)=>'<path stroke="white" opacity="'+(.24+i*.031)+'" d="'+[
'M-10 '+(180+i*4)+' Q90 '+(15+i*9)+' 195 '+(156-i*3),
'M-10 '+(90+i*6)+' C60 230 120 '+(40+i*6)+' 195 154',
'M'+(10+i*11)+' 235l-52-64 92-82 90 110',
'M-10 '+(120+i*6)+' q70 60 120 0t110 0',
'M30 180a'+(i*6+10)+' '+(i*3+10)+' -35 1 1 108 -48',
'M0 '+(90+i*7)+'L90 '+(200-i*6)+' 180 '+(80+i*8)][k]+'"/>').join('')+'</svg>'}

const palette=["#185598","#177367","#663980","#a34535","#805219","#394358"];
for(const e of document.querySelectorAll("[data-ic]"))e.insertAdjacentHTML("afterbegin",ic(e.dataset.ic));
on("create",()=>{el("make").showModal();el("title").focus()});
on("cancelNew",()=>el("make").close());
on("settingsOpen",()=>el("prefs").showModal());
async function library() {
  await lastSave;
  el("library").hidden = false;
  retile();
  $("main").hidden = true;
  const host = el("books");
  host.replaceChildren();
  el("query").value = "";
  const list = await db.books.orderBy("updated").reverse().toArray();
  el("subjects").replaceChildren();
  if(list.length)el("subjects").innerHTML="<small>สมุดล่าสุด</small>";
  for(const b of list.slice(0,6)){
    const link=button(el("subjects"),b.name,()=>open(b.id));
    const dot=document.createElement("i");dot.style.backgroundColor=b.cover;link.prepend(dot);
  }
  el("cover").value=palette[list.length%6];
  const recent=list.find(b=>b.id===pref("last"))||list[0];
  el("continueBlock").hidden=!recent;
  if(recent){
    el("subjectNote").textContent=recent.folder||"สมุดของฉัน";
    $("#resume strong").textContent=recent.name;
    $("#resume .mini").style.backgroundColor=recent.cover;
    el("locationNote").textContent="หน้า "+(recent.i+1)+" จาก "+recent.pages.length;
    $("#resume button").onclick=()=>open(recent.id);
  }
  const folders = new Map();
  for (let name of new Set(list.map((b) => b.folder))) {
    let parent = host,
      key = "";
    for (let part of (name || "ทั่วไป")
      .split("/")
      .map((v) => v.trim())
      .filter(Boolean)) {
      key += "/" + part;
      if (!folders.has(key)) {
        let node = document.createElement("details"),
          caption = document.createElement("summary");
        node.open = true;
        caption.textContent = part;
        if(!name)node.className="unfiled";
        node.append(caption);
        parent.append(node);
        folders.set(key, node);
      }
      parent = folders.get(key);
    }
    for (const b of list.filter((b) => b.folder === name)) {
      const a = document.createElement("article");
      let shelf=parent.querySelector(":scope > .shelfGrid");
      if(!shelf){shelf=document.createElement("div");shelf.className="shelfGrid";parent.append(shelf)}
      shelf.append(a);
      a.dataset.path = (name||"")+" "+b.name;
      a.dataset.key=b.id;
      const cover = button(a, b.name, () => open(b.id));
      cover.style.backgroundColor = b.cover;
      const idx=palette.indexOf(b.cover.toLowerCase());
      const motif=idx<0?Array.from(b.id).reduce((v,c)=>v+c.charCodeAt(0),0)%6:idx;
      cover.replaceChildren();
      if(!b.art)cover.insertAdjacentHTML("afterbegin",art(motif));
      const caption=document.createElement("em");caption.textContent=b.name;cover.append(caption);
      const tag=document.createElement("i");tag.textContent="F / "+String(motif+1).padStart(2,"0");cover.append(tag);
      const title=button(a,b.name,()=>open(b.id));title.className="bookTitle";
      const meta=document.createElement("small");meta.textContent=b.pages.length+" หน้า";a.append(meta);
      const menu=document.createElement("details");menu.className="manage";
      menu.innerHTML='<summary aria-label="จัดการสมุด">•••</summary>';a.append(menu);

      if (b.art)
        cover.style.backgroundImage =
          "linear-gradient(#0002,#0007),url(" + b.art + ")";
      const change = button(menu, "รูปปก", () =>
        pick("image/png,image/jpeg,image/webp", (file) => {
          let reader = new FileReader();
          reader.onload = async () => {
            b.art = reader.result;
            await editCover(b);
            library();
          };
          reader.readAsDataURL(file);
        }),
      );
      change.className="art";
      const star=button(a,"☆",()=>{
        const key="star."+b.id;
        keep(key,pref(key)==="1"?"0":"1");
        filterBooks();
      });
      star.className="pin";
      star.setAttribute("aria-label","รายการโปรด "+b.name);
      button(menu, b.pages.length + " หน้า · แก้ชื่อ/ย้าย", async () => {
        let t = prompt("ชื่อสมุด", b.name);
        if (!t) return;
        b.name = t;
        b.folder = prompt("โฟลเดอร์", name) ?? name;
        b.cover = prompt("สีปก เช่น #296450", b.cover) || b.cover;
        await editCover(b);
        tabs.delete(b.id);
        library();
      });
    }
  }
  filterBooks();
}
el("newbook").onsubmit = async (e) => {
  e.preventDefault();
  const b = {
    id: id(),
    name: el("title").value,
    folder: el("folder").value,
    cover: el("cover").value,
    pages: [blank()],
    i: 0,
    updated: Date.now(),
  };
  await db.books.add(b);
  el("make").close();el("newbook").reset();
  open(b.id);
};
async function leave() {
  if (B) {
    C.discardActiveObject();
    while(pendingCommits)await lastSave;
    if(!rescue.hidden)return false;
    try {await checkpoint()} catch {msg("บันทึกสมุดแล้ว แต่เก็บประวัติไม่ได้")}
    clearStrip();
    B = null;
    P = null;
  }
}
if (window.parent === window) {
  on("noteBrand", event => {
    event.preventDefault();
    el("home").click();
  });
  if (!labDest) on("back5", event => {
    event.preventDefault();
    el("allBooks").click();
  });
}
on("home", async () => {
  if(loading||await leave()===false)return;
  await library();
});
async function open(key) {
  if (loading) return;
  if(await leave()===false)return;
  B = await db.books.get(key);
  keep("last",key);
  tabs.set(key, B.name);
  el("tabs").replaceChildren();
  function tabBar(){
    el("tabs").replaceChildren();
    for(const [k,v] of tabs){
      const tab=button(el("tabs"),v,()=>open(k));
      tab.classList.toggle("active",key===k);
      tab.draggable=true;
      tab.ondragstart=e=>e.dataTransfer.setData("text/fusco",k);
      tab.ondragover=e=>e.preventDefault();
      tab.ondrop=e=>{
        e.preventDefault();
        const source=e.dataTransfer.getData("text/fusco");
        if(!tabs.has(source)||source===k)return;
        const order=[...tabs],from=order.findIndex(t=>t[0]===source),to=order.findIndex(t=>t[0]===k);
        order.splice(to,0,order.splice(from,1)[0]);tabs=new Map(order);tabBar();
      };
    }
  }
  tabBar();
  el("library").hidden = true;
  $("main").hidden = false;
  el("reference").hidden = true;
  lens.hidden = true;
  const resume=B.pages.findIndex(p=>p.id===localStorage.getItem("read12:"+B.id));
  await page(resume<0?B.i:resume,true);
  msg("✓ ในเครื่อง");
  try {await checkpoint()} catch {msg("เก็บประวัติไม่ได้ • สำรองไฟล์")}
  thumbs(B);
}
async function paper(p, c) {
  c.width = p.w;
  c.height = p.h;
  let g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, p.w, p.h);
  if (p.pdf) {
    let doc = docs.get(p.pdf);
    if (!doc) {
      let data = (await db.files.get(p.pdf)).data;
      doc = await pdf.getDocument({ data, isEvalSupported: false }).promise;
      docs.set(p.pdf, doc);
    }
    let pg = await doc.getPage(p.n);
    await pg.render({
      canvasContext: g,
      viewport: pg.getViewport({
        scale: p.w / pg.getViewport({ scale: 1 }).width,
      }),
    }).promise;
    return;
  }
  g.fillStyle = "#d6e4e9";
  let d = p.paper === "wide" ? 42 : 28;
  for (let y = d; y < p.h; y += d) {
    if (["grid", "line", "wide"].includes(p.paper)) g.fillRect(0, y, p.w, 1);
    if (p.paper === "dot")
      for (let x = d; x < p.w; x += d) g.fillRect(x, y, 2, 2);
  }
  if (p.paper === "grid")
    for (let x = d; x < p.w; x += d) g.fillRect(x, 0, 1, p.h);
}
async function thumbs(b) {
  for (let p of b.pages) {
    if (B !== b) return;
    if (!p.thumb && p !== P) {
      const c = document.createElement("canvas");
      await render(p, c);
      if (B !== b) return;
      const t = document.createElement("canvas");
      t.width = 100;
      t.height = Math.round((100 * p.h) / p.w);
      t.getContext("2d").drawImage(c, 0, 0, t.width, t.height);
      p.thumb = t.toDataURL("image/jpeg", 0.65);
      const a = $("aside").children[b.pages.indexOf(p)];
      if (a && !a.querySelector("img")) {
        let i = new Image();
        i.src = p.thumb;
        a.prepend(i);
      }
      await new Promise((r) => setTimeout(r, 40));
    }
  }
}
function nav() {
  const a = $("aside");
  a.replaceChildren();
  B.pages.forEach((p, i) => {
    let e = button(a, (p.star ? "★ " : "") + (i + 1), () => page(i));
    if (p.thumb) {
      let im = new Image();
      im.src = p.thumb;
      e.prepend(im);
    }
    e.classList.toggle("active", p === P);
  });
  el("mark").textContent = P.star ? "★" : "☆";
}
/* Only one Fabric editor. Neighbouring pages use disposable, flattened previews. */
const sheet=el("sheet"), strip=document.createElement("div"), slots=new Map();
strip.id="pageStrip";
scroll.append(strip);
const pageHistory=new WeakMap();
let flowBook=null, flowScale=0, focusTimer, previewFrame, drag=null, glide=0;
const flowing=()=>B && B===flowBook;
function clearStrip(){
  clearTimeout(focusTimer);
  cancelAnimationFrame(glide);
  fingers.clear();drag=null;
  scroll.prepend(sheet);
  strip.replaceChildren();
  slots.clear();
  flowBook=null;
  el("position12").hidden=true;
}
function setupStrip(){
  clearStrip();
  if(B.pages.length<2 && !B.pages[0]?.pdf)return;
  flowBook=B;
  flowScale=0;
  el("position12").hidden=false;
  for(const p of B.pages){
    const box=document.createElement("div");
    box.className="pdfSlot";
    const slot={box,p,top:0,preview:null};
    slots.set(p,slot);
    box.onpointerdown=e=>{
      if(P!==p && e.pointerType!=="touch" && !loading && pid===null){
        const index=B.pages.indexOf(p);
        if(index>=0)page(index,false,true);
      }
    };
    strip.append(box);
  }
}
function layoutStrip(){
  if(!flowing()||flowScale===z)return;
  flowScale=z;
  let y=0,width=0;
  for(const [p,s] of slots){
    s.top=y;
    s.box.style.width=p.w*z+"px";
    s.box.style.height=p.h*z+"px";
    y+=p.h*z+16;
    width=Math.max(width,p.w*z);
  }
  strip.style.width=width+"px";
}
function snapshot(){
  const s=slots.get(P);
  if(!s||!s.box.contains(sheet))return;
  const c=document.createElement("canvas");
  c.width=P.w;c.height=P.h;
  for(const layer of [el("bg"),el("ink")])c.getContext("2d").drawImage(layer,0,0);
  s.preview=c;
  s.box.replaceChildren(c);
}
function paintNeighbor(s){
  const c=document.createElement("canvas");
  s.preview=c;
  s.box.replaceChildren(c);
  render(s.p,c).catch(()=>{if(s.preview===c){s.preview=null;c.remove();}});
}
function updateStrip(){
  if(!flowing())return;
  const top=scroll.scrollTop-18,h=scroll.clientHeight;
  for(const [p,s] of slots){
    if(p===P)continue;
    if(s.top+p.h*z<top-h*.65||s.top>top+h*1.65){
      if(s.preview){s.preview.remove();s.preview=null;}
    }else if(!s.preview)paintNeighbor(s);
  }
}
// Explicit thumbnail navigation can be clamped at the bottom of a short
// document. Keep that page active until the user actually scrolls.
let selectedTop=null;
function followScroll(){
  if(!flowing())return;
  cancelAnimationFrame(previewFrame);
  previewFrame=requestAnimationFrame(updateStrip);
  clearTimeout(focusTimer);
  if(selectedTop!==null && Math.abs(scroll.scrollTop-selectedTop)<0.5)return;
  selectedTop=null;
  focusTimer=setTimeout(()=>{
    if(!flowing()||C.getActiveObject()?.isEditing)return;
    if(loading||pid!==null||touch.size||drag){followScroll();return;}
    const mid=scroll.scrollTop+scroll.clientHeight/2-18;
    let i=0;
    while(i<B.pages.length-1&&mid>slots.get(B.pages[i]).top+B.pages[i].h*z+8)i++;
    // At low zoom the midpoint can stay on a neighbour even at either end.
    const max=scroll.scrollHeight-scroll.clientHeight;
    if(max>2 && scroll.scrollTop<=1)i=0;
    else if(max>2 && scroll.scrollTop>=max-1)i=B.pages.length-1;
    if(B.pages[i]!==P)page(i,false,true);
  },100);
}
scroll.addEventListener("scroll",followScroll,{passive:true});
scroll.addEventListener("wheel",e=>{
  if(selectedTop===null||!flowing()||e.ctrlKey||!e.deltaY)return;
  const max=scroll.scrollHeight-scroll.clientHeight;
  if((e.deltaY>0&&scroll.scrollTop>=max-1)||(e.deltaY<0&&scroll.scrollTop<=1)){
    selectedTop=null;
    followScroll();
  }
},{passive:true});
const fingers=new Map();
scroll.addEventListener("pointerdown",e=>{
  cancelAnimationFrame(glide);
  if(!flowing()||e.button!==0||pid!==null)return;
  const finger=e.pointerType==="touch";
  if(finger && (performance.now()<penUntil||Math.max(e.width,e.height)>34))return;
  if(finger ? (!el("only").checked && mode!=="เลื่อน" && sheet.contains(e.target)) : mode!=="เลื่อน")return;
  if(finger && fingers.size>=2)return;
  e.stopPropagation();
  scroll.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId,[e.clientX,e.clientY]);
  drag={x:e.clientX,y:e.clientY,t:performance.now(),v:0};
  if(fingers.size===2){
    const [a,b]=fingers.values(),r=sheet.getBoundingClientRect();
    drag.zoom=[Math.max(1,dist(a,b)),z,((a[0]+b[0])/2-r.left)/z,((a[1]+b[1])/2-r.top)/z];
  }
},true);
scroll.addEventListener("pointermove",e=>{
  if(!drag||!fingers.has(e.pointerId))return;
  fingers.set(e.pointerId,[e.clientX,e.clientY]);
  if(drag.zoom){
    if(fingers.size!==2)return;
    const [a,b]=fingers.values(),[d,start,x,y]=drag.zoom;
    resize(start*dist(a,b)/d);
    const r=sheet.getBoundingClientRect();
    scroll.scrollBy(r.left+x*z-(a[0]+b[0])/2,r.top+y*z-(a[1]+b[1])/2);
    return;
  }
  const dy=drag.y-e.clientY,t=performance.now();
  drag.v=.55*drag.v+.45*dy/Math.max(8,t-drag.t);
  scroll.scrollBy(drag.x-e.clientX,dy);
  Object.assign(drag,{x:e.clientX,y:e.clientY,t});
});
function releaseDrag(e){
  if(!fingers.delete(e.pointerId)||fingers.size||!drag)return;
  const last=drag;drag=null;
  if(!last.zoom&&e.type==="pointerup"&&e.pointerType==="touch"&&performance.now()-last.t<70){
    let v=Math.max(-3,Math.min(3,last.v)),t=performance.now();
    function coast(now){
      const dt=Math.max(1,Math.min(32,now-t));t=now;
      scroll.scrollTop+=v*dt;
      v*=Math.exp(-dt/170);
      if(Math.abs(v)>.045)glide=requestAnimationFrame(coast);
    }
    glide=requestAnimationFrame(coast);
  }
  followScroll();
}
for(const type of ["pointerup","pointercancel","lostpointercapture"])scroll.addEventListener(type,releaseDrag);

const retile = tiled(el("tiles"), scroll, () => [P, z], docs);
function resize(v) {
  const current=slots.get(P);
  const delta=current?(scroll.scrollTop-current.top)/z:0;
  z = Math.max(0.18, Math.min(4, v));
  let width = P.w * z + "px",
    height = P.h * z + "px";
  for (let e of [el("sheet"), live, el("bg")])
    Object.assign(e.style, { width, height });
  C.setDimensions({ width, height }, { cssOnly: true });
  layoutStrip();
  if(current)scroll.scrollTop=current.top+delta*z;
  updateStrip();
  C.calcOffset();
  retile();
  el("fit").textContent = Math.round(z * 100) + "%";
}
function fit() {
  resize(Math.min(1, (scroll.clientWidth - 36) / P.w));
}
async function page(i,initial=false,fromScroll=false) {
  if (loading || !B || !B.pages[i]) return;
  el("share").disabled = loading = true;
  try {
    cancel();
    C.discardActiveObject();
    if(P)pageHistory.set(P,{undo,redo});
    if(initial || (!fromScroll && (slots.size!==B.pages.length || B.pages.some((p,k)=>slots.get(p)?.box!==strip.children[k])))){
      setupStrip();
      if(localStorage.notePen===undefined)el("only").checked=B.pages.some(p=>p.pdf);
    }else if(flowing())snapshot();
    P = B.pages[i];
    B.i = i;
    ({undo,redo}=pageHistory.get(P)||{undo:[],redo:[]});
    const slot=slots.get(P);
    if(slot){
      slot.preview=null;
      slot.box.replaceChildren(sheet);
      el("position12").textContent=(i+1)+" / "+B.pages.length;
      try{localStorage.setItem("read12:"+B.id,P.id);}catch{/* reading still works when storage is full */}
      layoutStrip();
      if(!fromScroll)scroll.scrollTop=slot.top;
    }
    C.clear();
    C.setDimensions({ width: P.w, height: P.h });
    live.width = P.w;
    live.height = P.h;
    await paper(P, el("bg"));
    await load(P.objects);
    if(slot&&!initial)resize(z);
    else fit();
    if(!fromScroll)scroll.scrollTop=slot?.top||0;
    if(!fromScroll){
      clearTimeout(focusTimer);
      selectedTop=slot?scroll.scrollTop:null;
      if(slot)updateStrip();
    }
    el("paper").value = P.paper;
    el("paper").disabled = !!P.pdf;
    anchor = [P.w / 2, P.h / 3];
    select(mode);
    thumb();
    nav();
    if(slot){
      const bar=$("aside"),active=bar.children[i];
      if(!bar.hidden && active){
        const r=active.getBoundingClientRect(),v=bar.getBoundingClientRect();
        if(r.top<v.top||r.bottom>v.bottom)bar.scrollTop+=r.top-v.top-12;
      }
    }
    if(!initial&&!fromScroll)save();
    drawLens();
  } finally {
    el("share").disabled = loading = false;
  }
}
async function load(objects) {
  await C.loadFromJSON({ objects });
  C.renderAll();
}
function thumb() {
  const t = document.createElement("canvas");
  t.width = 100;
  t.height = Math.round((P.h / P.w) * 100);
  for (let e of [el("bg"), el("ink")])
    t.getContext("2d").drawImage(e, 0, 0, t.width, t.height);
  P.thumb = t.toDataURL("image/jpeg", 0.65);
}
function commit() {
  if (loading || !P) return;
  C.renderAll();
  const old = P.objects,
    next = C.getObjects().map((o, i) => {
      let v = o.toObject(["pointsRaw", "kind", "uid", "base"]);
      return JSON.stringify(old[i]) === JSON.stringify(v) ? old[i] : v;
    });
  if (next.length === old.length && next.every((v, i) => old[i] === v)) return;
  undo.push(old);
  if (undo.length > 60) undo.shift();
  redo = [];
  P.objects = next;
  thumb();
  nav();
  save();
  drawLens();
}
C.on("object:modified", commit);
C.on("text:changed", commit);
async function back(src, dst) {
  if (!src.length || loading) return;
  el("share").disabled = loading = true;
  try {
    dst.push(P.objects);
    P.objects = src.pop();
    await load(P.objects);
    thumb();
    nav();
    save();
    drawLens();
  } finally {
    el("share").disabled = loading = false;
  }
}
function select(m) {
  if (pid !== null) cancel();
  mode = m;
  live.style.pointerEvents = m === "เลือก" ? "none" : "auto";
  if (m !== "เลือก") {
    C.discardActiveObject();
    C.requestRenderAll();
  }
  el("chosen").textContent = m;
  el("angle").hidden = m !== "ไม้บรรทัด";
  for (let e of el("tools").children) {
    const hit = e.dataset.label === m;
    e.classList.toggle("active", hit);
    e.setAttribute("aria-pressed", String(hit));
  }
}
const tool = (label, f) => button(el("tools"), label, f);
tool("↶", () => back(undo, redo));
tool("↷", () => back(redo, undo));
for (let m of [
  "ปากกา",
  "หมึกซึม",
  "ไฮไลต์",
  "ลบส่วน",
  "ลบเส้น",
  "ลบไฮไลต์",
  "เลือก",
  "บ่วง",
  "ไม้บรรทัด",
  "เลื่อน",
])
  tool(m, () => select(m));
const active = () => C.getActiveObjects();
function activate(items) {
  select("เลือก");
  C.discardActiveObject();
  if (items.length)
    C.setActiveObject(
      items.length === 1
        ? items[0]
        : new F.ActiveSelection(items, { canvas: C }),
    );
  C.requestRenderAll();
}
async function paste(src) {
  if (!src) return;
  let o = await src.clone(["pointsRaw", "kind", "base"]);
  C.discardActiveObject();
  o.left += 18;
  o.top += 18;
  o.canvas = C;
  if (o instanceof F.ActiveSelection) o.forEachObject((x) => C.add(x));
  else C.add(o);
  select("เลือก");
  C.setActiveObject(o);
  o.setCoords();
  commit();
}
tool("คัดลอก", async () => {
  let o = C.getActiveObject();
  if (o) clip = await o.clone(["pointsRaw", "kind", "base"]);
});
tool("วาง", () => paste(clip));
tool("ทำซ้ำ", () => paste(C.getActiveObject()));
tool("เปลี่ยนสี", () => {
  for (let o of active())
    if (!o.isType("Image"))
      o.set(
        o.fill && o.fill !== "transparent" ? "fill" : "stroke",
        el("color").value,
      );
  commit();
});
tool("ลบที่เลือก", () => {
  let a = active();
  C.discardActiveObject();
  C.remove(...a);
  commit();
});
function insert(o) {
  o.set({
    left: Math.max(5, scroll.scrollLeft / z + 35),
    top: Math.max(5, Math.max(0,scroll.scrollTop-(slots.get(P)?.top||0)) / z + 60),
  });
  C.add(o);
  activate([o]);
  commit();
}
tool("T ข้อความ", () => {
  let t = prompt("ข้อความ");
  if (t)
    insert(
      new F.IText(t, {
        fontFamily: "Thai",
        fontSize: 26,
        fill: el("color").value,
      }),
    );
});
async function image(url) {
  let o = await F.FabricImage.fromURL(url);
  o.scaleToWidth(Math.min(o.width, P.w * 0.65));
  insert(o);
}
tool("รูปภาพ", () =>
  pick("image/png,image/jpeg,image/webp", (file) => {
    let r = new FileReader();
    r.onload = () => image(r.result);
    r.readAsDataURL(file);
  }),
);
const fav = JSON.parse(localStorage.getItem("notePens") || "[]");
function presets() {
  el("presets").replaceChildren();
  fav.forEach(([m, c, w]) => {
    let e = button(el("presets"), "● " + w, () => {
      select(m);
      el("color").value = c;
      el("size").value = w;
    });
    e.style.color = c;
    e.title = m;
  });
}
on("fav", () => {
  fav.unshift([mode, el("color").value, el("size").value]);
  fav.length = Math.min(fav.length, 4);
  localStorage.setItem("notePens", JSON.stringify(fav));
  presets();
});
presets();

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function path(pts, w, kind, final = true) {
  let outline = getStroke(pts, {
    size: w,
    thinning: kind === "หมึกซึม" ? Number(el("thin10").value)/100 : 0,
    streamline: Number(el("steady10").value)/100,
    smoothing: Number(el("smooth10").value)/100,
    simulatePressure: false,
    last: final,
  });
  return "M" + outline.map((p) => p.join(" ")).join("L") + "Z";
}
function stroke(
  pts,
  kind = mode,
  color = el("color").value,
  w = +el("size").value * (kind === "ไฮไลต์" ? 6 : 1),
) {
  let o = new F.Path(path(pts, w, kind), {
    fill: color,
    opacity: kind === "ไฮไลต์" ? 0.32 : 1,
    strokeWidth: 0,
  });
  o.pointsRaw = pts;
  o.kind = kind;
  o.base = w;
  return o;
}
function world(o) {
  return o.pointsRaw.map(([x, y, p]) => {
    let v = new F.Point(x - o.pathOffset.x, y - o.pathOffset.y).transform(
      o.calcTransformMatrix(),
    );
    return [v.x, v.y, p];
  });
}
function erase(pts) {
  pts = pts.flatMap((p, i) => {
    let q = pts[i + 1];
    if (!q) return [p];
    let n = Math.max(1, Math.ceil(dist(p, q) / 4));
    return Array.from({ length: n }, (_, j) =>
      p.map((v, k) => v + ((q[k] - v) * j) / n),
    );
  });
  let r = +el("size").value + 7,
    hit = (p) => pts.some((q) => dist(p, q) <= r);
  const box = pts.reduce(
    (b, [x, y]) => [
      Math.min(x - r, b[0]),
      Math.min(y - r, b[1]),
      Math.max(x + r, b[2]),
      Math.max(y + r, b[3]),
    ],
    [Infinity, Infinity, -Infinity, -Infinity],
  );
  for (let o of C.getObjects()) {
    let { left, top, width, height } = o.getBoundingRect();
    if (
      left > box[2] ||
      top > box[3] ||
      left + width < box[0] ||
      top + height < box[1]
    )
      continue;
    if (!o.pointsRaw || (mode === "ลบไฮไลต์" && o.kind !== "ไฮไลต์")) continue;
    let a = world(o),
      b = [];
    a.forEach((p, i) => {
      let q = a[i + 1];
      b.push(p);
      if (q) {
        let n = Math.ceil(dist(p, q) / 4);
        for (let j = 1; j < n; j++)
          b.push(p.map((v, k) => v + ((q[k] - v) * j) / n));
      }
    });
    if (!b.some(hit)) continue;
    let idx = C.getObjects().indexOf(o);
    C.remove(o);
    if (mode === "ลบส่วน") {
      let parts = [[]];
      for (let v of b)
        if (hit(v)) {
          if (parts.at(-1).length) parts.push([]);
        } else parts.at(-1).push(v);
      for (let part of parts)
        if (part.length)
          C.insertAt(idx++, stroke(part, o.kind, o.fill, o.base * o.scaleX));
    }
  }
}
function inside(p, poly) {
  let yes = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    let [x, y] = poly[i],
      [u, v] = poly[j];
    if (y > p.y !== v > p.y && p.x < ((u - x) * (p.y - y)) / (v - y) + x)
      yes = !yes;
  }
  return yes;
}
let pending = 0;
function queued() {
  if (!pending)
    pending = requestAnimationFrame(() => {
      pending = 0;
      preview();
    });
}
let a = [],
  pid = null,
  touch = new Map(),
  pinch,
  hold,
  shape = false,
  frames = [],
  pan;
function drawLens() {
  if (lens.hidden) return;
  let g = lens.getContext("2d");
  g.fillStyle = "#e4ebe7";
  g.fillRect(0, 0, 900, 220);
  for (let e of [el("bg"), el("ink"), live])
    g.drawImage(
      e,
      anchor[0] - 150,
      anchor[1] - 110 / 3,
      300,
      220 / 3,
      0,
      0,
      900,
      220,
    );
}
function pt(e, node) {
  let r = node.getBoundingClientRect(),
    x = (e.clientX - r.left) / r.width,
    y = (e.clientY - r.top) / r.height;
  return [
    ...(node === lens
      ? [anchor[0] + (x - 0.5) * 300, anchor[1] + ((y - 0.5) * 220) / 3]
      : [x * P.w, y * P.h]),
    e.pointerType === "pen" && e.pressure ? e.pressure : 0.5,
  ];
}
function outline() {
  if (mode === "ไม้บรรทัด" || shape)
    return smart(a, mode === "ไม้บรรทัด", el("lockangle").checked);
  return a;
}
function guide() {
  const [u, v] = outline(),
    dx = v[0] - u[0],
    dy = v[1] - u[1],
    angle = Math.atan2(dy, dx),
    length = Math.hypot(dx, dy);
  ctx.save();
  ctx.translate(u[0], u[1]);
  ctx.rotate(angle);
  ctx.fillStyle = "#a0dacc99";
  ctx.fillRect(0, 5, length, 31);
  ctx.strokeStyle = "#246b61";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= length; x += 10) {
    ctx.moveTo(x, 5);
    ctx.lineTo(x, x % 50 ? 14 : 23);
  }
  ctx.stroke();
  ctx.restore();
  el("chosen").textContent =
    "ไม้บรรทัด · " +
    Math.round(length) +
    " u / " +
    Math.round((angle * 180) / Math.PI) +
    "°";
}
function preview() {
  if (!a.length) return;
  const t = performance.now();
  ctx.clearRect(0, 0, P.w, P.h);
  ctx.save();
  if (mode === "บ่วง" || mode.startsWith("ลบ")) {
    ctx.strokeStyle = "#3874bd";
    ctx.lineWidth = mode === "บ่วง" ? 2 : 14 + 2 * el("size").value;
    ctx.globalAlpha = 0.45;
    ctx.setLineDash(mode === "บ่วง" ? [6, 3] : []);
    ctx.beginPath();
    a.forEach((p) => ctx.lineTo(p[0], p[1]));
    ctx.stroke();
  } else {
    ctx.fillStyle = el("color").value;
    ctx.globalAlpha = mode === "ไฮไลต์" ? 0.32 : 1;
    ctx.fill(
      new Path2D(
        path(outline(), +el("size").value * (mode === "ไฮไลต์" ? 6 : 1), mode),
      ),
    );
  }
  ctx.restore();
  if (mode === "ไม้บรรทัด") guide();
  drawLens();
  frames.push(performance.now() - t);
  if (frames.length > 150) frames.shift();
}
function cancel() {
  clearTimeout(hold);
  pid = null;
  a = [];
  shape = false;
  ctx.clearRect(0, 0, live.width, live.height);
}
let penUntil = 0;
const midpoint = () => {
  let [a, b] = touch.values();
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
};
el("only").checked = localStorage.notePen === "1";
el("only").onchange = () =>
  (localStorage.notePen = el("only").checked ? "1" : "0");
for (let node of [live, lens]) {
  node.onpointerdown = (e) => {
    if (loading || e.button !== 0) return;
    if (
      e.pointerType === "touch" &&
      (Math.max(e.width, e.height) > 34 ||
        performance.now() < penUntil ||
        touch.size >= 2)
    )
      return;
    if (e.pointerType === "pen") {
      penUntil = performance.now() + 420;
      if (touch.size) {
        cancel();
        touch.clear();
        pinch = null;
      }
    }
    node.setPointerCapture(e.pointerId);
    if (e.pointerType === "touch") {
      if (pid !== null && !touch.has(pid)) return;
      touch.set(e.pointerId, [e.clientX, e.clientY]);
      if (touch.size === 2) {
        cancel();
        const r = live.getBoundingClientRect(),
          [mx, my] = midpoint();
        pinch = [
          dist(...touch.values()),
          z,
          (mx - r.left) / z,
          (my - r.top) / z,
        ];
        return;
      }
      if (el("only").checked && mode !== "เลื่อน") return;
    }
    if (e.pointerType === "pen" && touch.has(pid)) {
      cancel();
      touch.clear();
    }
    if (pid !== null || mode === "เลือก") return;
    pid = e.pointerId;
    pan = [e.clientX, e.clientY, scroll.scrollLeft, scroll.scrollTop];
    a = [pt(e, node)];
    shape = false;
    if (mode !== "เลื่อน") preview();
  };
  node.onpointermove = (e) => {
    if (touch.has(e.pointerId)) {
      touch.set(e.pointerId, [e.clientX, e.clientY]);
      if (touch.size === 2 && pinch) {
        resize((pinch[1] * dist(...touch.values())) / Math.max(1, pinch[0]));
        const r = live.getBoundingClientRect(),
          [mx, my] = midpoint();
        scroll.scrollBy(r.left + pinch[2] * z - mx, r.top + pinch[3] * z - my);
        return;
      }
    }
    if (e.pointerId !== pid) return;
    if (mode === "เลื่อน") {
      scroll.scrollLeft = pan[2] + pan[0] - e.clientX;
      scroll.scrollTop = pan[3] + pan[1] - e.clientY;
      return;
    }
    if (shape) return;
    let samples = e.getCoalescedEvents?.();
    for (let v of samples?.length ? samples : [e]) {
      let p = pt(v, node);
      if (dist(p, a.at(-1)) > 0.45) a.push(p);
    }
    clearTimeout(hold);
    if (
      el("snap").checked &&
      ["ปากกา", "หมึกซึม"].includes(mode) &&
      a.some((p) => dist(p, a[0]) > 38)
    )
      hold = setTimeout(() => {
        shape = true;
        preview();
      }, 520);
    queued();
  };
  node.onpointerup = (e) => {
    if (e.pointerType === "pen") penUntil = performance.now() + 270;
    touch.delete(e.pointerId);
    if (touch.size < 2) pinch = null;
    if (e.pointerId !== pid) return;
    if (mode === "เลื่อน") {
      anchor = pt(e, node);
      cancel();
      drawLens();
      return;
    }
    if (!shape) {
      let end = pt(e, node);
      if (dist(a.at(-1), end) > 1) a.push(end);
    }
    if (mode === "บ่วง")
      activate(C.getObjects().filter((o) => inside(o.getCenterPoint(), a)));
    else if (mode.startsWith("ลบ")) erase(a);
    else C.add(stroke(outline()));
    cancel();
    commit();
    el("perf").textContent =
      "วาดสด p95 " +
      (
        frames.slice().sort((x, y) => x - y)[
          Math.floor(frames.length * 0.95)
        ] || 0
      ).toFixed(1) +
      " ms";
  };
  node.onpointercancel = (e) => {
    if (e.pointerType === "pen") penUntil = performance.now() + 270;
    touch.delete(e.pointerId);
    if (touch.size < 2) pinch = null;
    if (e.pointerId === pid) cancel();
  };
}
on("window", () => {
  lens.hidden = !lens.hidden;
  anchor = [
    (scroll.scrollLeft + scroll.clientWidth / 2) / z,
    (scroll.scrollTop-(slots.get(P)?.top||0)+scroll.clientHeight/2)/z,
  ];
  drawLens();
  if (!lens.hidden) msg("ใช้เลื่อน แตะจุดขยาย");
});
on("side", () => {
  $("aside").hidden = !$("aside").hidden;
  fit();
});
on("full", () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen(),
);
on("minus", () => resize(z / 1.2));
on("plus", () => resize(z * 1.2));
on("fit", fit);
on("mark", () => {
  P.star = !P.star;
  nav();
  save();
});
el("paper").onchange = async (e) => {
  P.paper = e.target.value;
  await paper(P, el("bg"));
  thumb();
  nav();
  save();
};
function add(p) {
  if (loading) return;
  B.pages.splice(B.i + 1, 0, p);
  page(B.i + 1);
}
on("add", () => add(blank()));
on("land", () => add(blank(true)));
on("dup", () => add({ ...structuredClone(P), id: id() }));
function move(d) {
  if (loading) return;
  let i = B.i + d;
  if (B.pages[i]) {
    B.pages.splice(B.i, 1);
    B.pages.splice(i, 0, P);
    page(i);
  }
}
on("up", () => move(-1));
on("down", () => move(1));
on("trash", async () => {
  if (B.pages.length > 1 && confirm("ลบหน้านี้?")) {
    await checkpoint();
    B.pages.splice(B.i, 1);
    page(Math.min(B.i, B.pages.length - 1));
  }
});
on("versions", async () => {
  await lastSave;
  let h = el("history");
  h.replaceChildren();
  for (let v of await db.versions
    .where("book")
    .equals(B.id)
    .reverse()
    .toArray()) {
    button(
      h,
      "กู้เป็นสำเนา · " +
        new Date(v.time).toLocaleString() +
        " · " +
        v.b.pages.length +
        " หน้า",
      () => {
        $("dialog").close();
        copyBook(v.b);
      },
    );
    h.append(document.createElement("br"));
  }
  $("dialog").showModal();
});
on("dclose", () => $("dialog").close());
async function copyBook(b, sample=false, records=[]) {
  b.id = id();
  if(!sample)b.name += " (กู้คืน)";
  b.updated = Date.now();
  b.revision=0;
  await db.transaction("rw",db.books,db.files,async()=>{
    if(records.length)await db.files.bulkAdd(records);
    await db.books.add(b);
  });
  await open(b.id);
}
on("pdfBook",()=>pick("application/pdf",f=>importPDF(f,null)));
on("import",()=>pick("application/pdf",f=>importPDF(f,B)));
async function importPDF(f,owner,lessonID=null){
  const control=el(owner?"import":"pdfBook");
  if(control.disabled)return;
  control.disabled=true;
  const original=control.textContent;
  control.textContent="กำลังเปิด PDF…";
  let doc;
  try {
    const data=await f.arrayBuffer(),key=id();
    doc=await pdf.getDocument({data:data.slice(0),isEvalSupported:false}).promise;
    let list = [];
    for (let n = 1; n <= doc.numPages; n++) {
      let pg = await doc.getPage(n),
        v = pg.getViewport({ scale: 1 }),
        k = 1300 / Math.max(v.width, v.height);
      list.push({
        ...blank(),
        pdf: key,
        n,
        paper: "pdf",
        w: Math.round(v.width * k),
        h: Math.round(v.height * k),
      });
    }
    if(owner!==B || loading)throw Error("changed");
    if(!owner){
      const book={id:lessonID||id(),name:f.name.replace(/\.pdf$/i,"")||"PDF",cover:"#17604e",
        folder:lessonID?"ใบงานจากครู":"ใบงาน PDF",pages:list,i:0,revision:0,updated:Date.now()};
      await db.transaction("rw",db.books,db.files,async()=>{
        await db.files.add({id:key,data});
        await db.books.add(book);
      });
      if(!B)await open(book.id);
    }else{
      await checkpoint();
      await db.files.add({id:key,data});
      if(B!==owner || loading)throw Error("changed");
      B.pages.splice(B.i+1,0,...list);
      await page(B.i+1);
      thumbs(B);
    }
  }catch(e){
    alert(e.message==="changed"?"เปลี่ยนสมุดระหว่างนำเข้า กรุณาเลือกไฟล์ใหม่":"เปิด PDF ไม่สำเร็จ ตรวจสอบว่าไฟล์ไม่เสีย ไม่ติดรหัสผ่าน และมีพื้นที่ว่างในเครื่อง");
  }finally{
    control.disabled=false;
    control.textContent=original;
    if(doc)await doc.destroy();
  }
}
async function render(p, c, transparent = false) {
  if (transparent) {
    c.width = p.w;
    c.height = p.h;
  } else await paper(p, c);
  let t = new F.StaticCanvas(null, {
    width: p.w,
    height: p.h,
    enableRetinaScaling: false,
  });
  await t.loadFromJSON({ objects: p.objects });
  t.renderAll();
  c.getContext("2d").drawImage(t.lowerCanvasEl, 0, 0);
  await t.dispose();
}
import { openPacket } from "./packet.mjs";
on("share", () => {
  if (loading || !B || pid != null || C.getActiveObject()?.isEditing)
    return msg("รอโหลดหรือจบการเขียนก่อน");
  openPacket(B.pages, render, download, msg, labDest?.locked ? null : labDest);
});
on("export", async () => {
  msg("กำลังส่งออก…");
  await vectorExport(structuredClone(B), db, render, download);
  msg(rescue.hidden ? "ส่งออกแล้ว" : "ส่งออกแล้ว • ยังไม่บันทึกในเครื่อง");
});
async function compare(i) {
  if (!B.pages[i]) return;
  refIndex = i;
  el("reference").hidden = false;
  el("num").textContent = i + 1 + " / " + B.pages.length;
  await render(B.pages[i], ref);
  fit();
}
on("split", () => compare(Math.max(0, B.i - 1)));
on("prev", () => compare(refIndex - 1));
on("next", () => compare(refIndex + 1));
on("close", () => {
  el("reference").hidden = true;
  fit();
});
let crop;
on("cut", () => {
  crop = true;
  msg("ลากกรอบบนหน้าเทียบ");
});
function rp(e) {
  let r = ref.getBoundingClientRect();
  return [
    ((e.clientX - r.left) * ref.width) / r.width,
    ((e.clientY - r.top) * ref.height) / r.height,
  ];
}
ref.onpointerdown = (e) => {
  if (crop) {
    crop = rp(e);
    ref.setPointerCapture(e.pointerId);
  }
};
ref.onpointerup = (e) => {
  if (!Array.isArray(crop)) return;
  let [x, y] = crop,
    [u, v] = rp(e),
    c = document.createElement("canvas");
  crop = false;
  c.width = Math.abs(x - u);
  c.height = Math.abs(y - v);
  if (c.width < 3 || c.height < 3) return;
  c.getContext("2d").drawImage(ref, -Math.min(x, u), -Math.min(y, v));
  image(c.toDataURL());
};
async function backupData(){
  let b = structuredClone(B),
    files = {};
  for (let p of b.pages)
    if (p.pdf && !files[p.pdf]) {
      let a = new Uint8Array((await db.files.get(p.pdf)).data),
        s = "";
      for (let i = 0; i < a.length; i += 16384)
        s += String.fromCharCode(...a.subarray(i, i + 16384));
      files[p.pdf] = btoa(s);
    }
  return {b,files};
}
on("backup",async()=>{
  const data=await backupData();
  download(new Blob([JSON.stringify(data)]),data.b.name+".fusco");
});
async function restoreBook(f, sample=false) {
    const { b, files } = JSON.parse(await f.text());
    const pageIds=new Set();
    const validPage=p=>p&&typeof p==="object"&&!Array.isArray(p)&&
      typeof p.id==="string"&&p.id.length>0&&p.id.length<=160&&
      typeof p.paper==="string"&&p.paper.length<=24&&
      (p.paper!=="pdf"||(typeof p.pdf==="string"&&p.pdf.trim().length>0))&&Array.isArray(p.objects)&&
      p.w>0&&p.h>0&&p.w<=3000&&p.h<=3000&&[p.w,p.h].every(Number.isFinite)&&
      !pageIds.has(p.id)&&(pageIds.add(p.id),true);
    if(!b?.pages?.length||!Array.isArray(b.pages)||!b.pages.every(validPage)||
       typeof b.name!=="string"||typeof b.folder!=="string"||
       !Number.isInteger(b.i)||!b.pages[b.i])throw Error("รูปแบบไม่ถูกต้อง");
    const records=[];
    for(const k of new Set(b.pages.filter(p=>p.pdf).map(p=>p.pdf))){
      if(typeof k!=="string"||!Object.hasOwn(files,k)||typeof files[k]!=="string")throw Error();
      const key=id(),data=Uint8Array.from(atob(files[k]),x=>x.charCodeAt(0)).buffer;
      const doc=await pdf.getDocument({data:data.slice(0),isEvalSupported:false}).promise;
      try{
        for(const p of b.pages)if(p.pdf===k){
          if(!Number.isInteger(p.n)||p.n<1||p.n>doc.numPages)throw Error();
          await doc.getPage(p.n);p.pdf=key;
        }
      }finally{await doc.destroy()}
      records.push({id:key,data});
    }
    await copyBook(b,sample,records);
}
on("restore",()=>pick(".fusco",f=>restoreBook(f).catch(()=>{
  msg("เปิดสำเนาไม่ได้");
  alert("เปิดไฟล์ไม่สำเร็จ ตรวจสอบไฟล์ .fusco เอกสาร PDF และพื้นที่ว่าง");
})));
{
  el("sample5").hidden=false;
  on("sample5",async()=>{
    el("sample5").disabled=true;
    try{
      const response=await fetch("./sample5.fusco");
      if(!response.ok)throw Error();
      await restoreBook(response,true);
    }catch{msg("เปิดตัวอย่างไม่สำเร็จ ลองเปิดไฟล์ Demo.fusco")}
    finally{el("sample5").disabled=false}
  });
}
window.addEventListener("keydown", (e) => {
  if (
    !B || el("packet").open ||
    C.getActiveObject()?.isEditing ||
    e.target.matches("input,textarea")
  )
    return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    e.shiftKey ? back(redo, undo) : back(undo, redo);
  }
});
icons();
el("theme").setAttribute("data-switch","");
el("theme").textContent=localStorage.noteNight==="1"?"☀":"☾";
document.body.classList.toggle("night",localStorage.noteNight==="1");
import {study} from "./study10.mjs";
async function pdfOf(p){
  if(!docs.has(p.pdf)){
    const data=(await db.files.get(p.pdf)).data;
    docs.set(p.pdf,await pdf.getDocument({data,isEvalSupported:false}).promise);
  }
  return docs.get(p.pdf);
}
async function extract(p){
  const text=p.objects.map(o=>o.text||"").filter(Boolean);
  if(p.pdf){
    const pg=await (await pdfOf(p)).getPage(p.n);
    const content=await pg.getTextContent();
    text.push(content.items.map(i=>(i.str||"")+(i.hasEOL?"\n":" ")).join(""));
  }
  return text.join("\n");
}
async function outlinePDF(){
  if(!P.pdf)return [];
  const key=P.pdf,source=await pdfOf(P),list=B.pages,result=[];
  async function walk(nodes){
    for(const node of nodes||[]){
      const target=typeof node.dest==="string"?await source.getDestination(node.dest):node.dest;
      if(target?.length){
        const n=(typeof target[0]==="number"?target[0]:await source.getPageIndex(target[0]))+1;
        const index=list.findIndex(p=>p.pdf===key&&p.n===n);
        if(index>=0)result.push([node.title,index]);
      }
      await walk(node.items);
    }
  }
  await walk(await source.getOutline());return result;
}
for(const k of ["steady10","smooth10","thin10"]){
  const input=el(k);
  input.value=localStorage[k]??input.value;
  input.oninput=()=>{localStorage[k]=input.value;el(k+"Val").textContent=input.value+"%"};
  input.oninput();
}
el("noInvert10").checked=localStorage.paperLight==="1";
el("noInvert10").onchange=()=>{
  document.body.classList.toggle("paperLight",el("noInvert10").checked);
  localStorage.paperLight=el("noInvert10").checked?"1":"0";
};
el("noInvert10").onchange();
study({book:()=>B,page,render,extract,outline:outlinePDF,backup:backupData,restore:restoreBook,dest:labDest});
function pref(key){try{return localStorage.getItem("fusco.shelf."+key)}catch{return null}}
function keep(key,value){try{localStorage.setItem("fusco.shelf."+key,value)}catch{alert("บันทึกการตั้งค่าไม่ได้")}}
function filterBooks(){
  const q=el("query").value.trim().toLowerCase();
  const stars=el("starBooks").getAttribute("aria-pressed")==="true";
  let count=0;
  for(const card of document.querySelectorAll("#books article")){
    const saved=pref("star."+card.dataset.key)==="1";
    const pin=card.querySelector(".pin");
    pin.innerHTML=ic("star");
    pin.setAttribute("aria-pressed",String(saved));
    card.hidden=(stars&&!saved)||!card.dataset.path.toLowerCase().includes(q);
    if(!card.hidden)count++;
  }
  for(const folder of document.querySelectorAll("#books details:not(.manage)")){
    folder.hidden=!folder.querySelector("article:not([hidden])");
    if(q||stars)folder.open=true;
  }
  el("empty").hidden=!!q||stars||!!count;
  el("total").textContent=count?count+" เล่ม":q?"ไม่พบสมุด":stars?"แตะ ☆ บนปกเพื่อเพิ่มรายการโปรด":"0 เล่ม";
  el("continueBlock").hidden=!!q||stars||!count;
  const list=pref("layout")==="list";
  el("books").classList.toggle("rows",list);
  el("layout").textContent=list?"ดูเป็นปก":"ดูเป็นรายการ";
}
for(const key of ["allBooks","starBooks"])on(key,()=>{
  for(const k of ["allBooks","starBooks"])el(k).setAttribute("aria-pressed",String(k===key));
  el("query").value="";
  filterBooks();
});
on("layout",()=>{keep("layout",pref("layout")==="list"?"grid":"list");filterBooks()});
el("query").oninput=filterBooks;
await document.fonts.load("16px Thai");
const lesson=/^#lesson=([A-Z2-9]{6})\/([0-9a-f]{16})$/.exec(location.hash);
if(window.parent!==window){
  el("home").hidden=true;
  document.querySelector("header a").removeAttribute("href");
  window.lessonAnswer=async()=>{
    if(!lesson||B?.id!=='class-'+lesson[1]+'-'+lesson[2]||!await window.finishLesson())throw Error('กรุณารอให้บันทึกสมุดเสร็จ');
    let answer;
    await vectorExport(structuredClone(B), db, render, blob=>{answer=blob;});
    return answer;
  };
  window.finishLesson=async()=>{
    if(loading||pid!==null){msg("รอให้จบการเขียนก่อน");return false;}
    C.discardActiveObject();
    while(pendingCommits)await lastSave;
    return rescue.hidden;
  };
}
if(lesson){
  const [,code,aid]=lesson;
  const endpoint="/api/student/"+code+"/assignment/"+aid;
  try{
    msg("กำลังเปิดใบงาน…");
    const info=await fetch(endpoint,{cache:"no-store"});
    if(!info.ok)throw Error();
    const {assignment}=await info.json();
    const key="class-"+code+"-"+aid;
    if(await db.books.get(key))await open(key);
    else {
      const res=await fetch(endpoint+"/pdf",{cache:"no-store"});
      if(!res.ok)throw Error();
      const data=await res.blob();
      if(data.size!==assignment.pdfSize)throw Error();
      await importPDF(new File([data],assignment.title+".pdf",{type:"application/pdf"}),null,key);
    }
  }catch{msg("เปิดใบงานไม่ได้ ตรวจการเชื่อมต่อแล้วกลับห้องเพื่อลองใหม่");}
}else await library();

const jump = /^#book=([0-9a-f-]{36})$/.exec(location.hash);
if(jump){
  history.replaceState(null,'',location.pathname);
  if(await db.books.get(jump[1]))await open(jump[1]);
  else msg('ไม่พบสำเนาในเครื่องนี้');
}
