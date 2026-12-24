import {deliver} from "./queue10.mjs";
const get = id => document.getElementById(id);

// Use the preview pixels, not copyPages: source PDFs may contain other content.
export async function exportSelectedPages(images) {
  if (!images.length || images.length > 10) throw Error("Invalid selection");
  const doc = await PDFLib.PDFDocument.create({updateMetadata:false});
  for (const image of images) {
    const png = await doc.embedPng(image);
    const scale = 842 / Math.max(png.width,png.height);
    const width = png.width*scale, height = png.height*scale;
    doc.addPage([width,height]).drawImage(png,{x:0,y:0,width,height});
  }
  return new Blob([await doc.save()],{type:"application/pdf"});
}

export function openPacket(pages, render, download, msg, dest=null) {
  const modal = get("packet"), target = get("destination"), choices = get("choices");
  const info = get("packetInfo"), review = get("review"), approve = get("approve");
  const confirm = get("confirmCopy"), proof = get("proof"), edit = get("editCopy");
  const selected = new Set();
  let active = true, copy, payload, busy=false;
  const send=get("send5"), token=sessionStorage.f5;
  const close=get("shareCancel");
  if(dest) {
    target.replaceChildren(new Option(dest.caption,dest.caption));
    target.disabled=true;
    document.querySelector("label[for=destination]").textContent="ปลายทางที่เลือกจากห้องเรียน";
    get("mode5").textContent="FUSCO　 /　 ห้องทดลองบนเครื่องนี้";
  }
  const valid = () => active && modal.open;
  const order = () => [...selected].sort((a,b)=>a-b);
  function count() {
    review.disabled = !target.value || !selected.size;
    info.textContent = selected.size ? "เลือก "+selected.size+" หน้า · "+order().map(i=>i+1).join(", ") : "ยังไม่ได้เลือกหน้า";
    for (const btn of choices.children)
      btn.disabled = selected.size >= 10 && btn.getAttribute("aria-pressed") !== "true";
  }
  function step(preview) {
    get("chooseStep").hidden = review.hidden = preview;
    get("proofStep").hidden = edit.hidden = confirm.hidden = !preview;
    send.hidden=!dest||!preview;
    send.disabled=true;
    approve.checked = false;
    confirm.disabled = true;
    modal.scrollTop = 0;
    get("packetTitle").textContent = preview ? "ตรวจสำเนาก่อนดาวน์โหลด" : "เลือกหน้าสำหรับครู";
  }
  function reset() {
    copy = payload = null;
    send.textContent="ส่งเข้าห้อง";
    proof.replaceChildren();
    step(false);
    count();
  }
  function dismiss() {
    if(busy)return;
    send.onclick=null;
    get("shareCancel").textContent="ยกเลิก";
    active = false;
    copy = null;
    choices.replaceChildren();
    proof.replaceChildren();
    target.selectedIndex = 0;
    target.onchange = review.onclick = edit.onclick = approve.onchange = confirm.onclick = null;
    modal.oncancel = get("shareCancel").onclick = null;
    modal.close();
  }
  choices.replaceChildren();
  pages.forEach((page,i)=>{
    const btn = document.createElement("button");
    btn.dataset.page = i+1;
    btn.setAttribute("aria-pressed","false");
    if (page.thumb?.startsWith("data:image/")) {
      const img = new Image();
      img.alt = ""; img.src = page.thumb;
      btn.append(img);
    }
    btn.append("หน้า "+(i+1));
    btn.onclick = ()=>{
      if (selected.has(i)) selected.delete(i);
      else if(selected.size<10) selected.add(i);
      btn.setAttribute("aria-pressed",String(selected.has(i)));
      count();
    };
    choices.append(btn);
  });
  target.selectedIndex = 0;
  target.onchange = count;
  edit.onclick = reset;
  get("shareCancel").onclick = dismiss;
  modal.oncancel = e=>{e.preventDefault();dismiss();};
  approve.onchange = ()=>{send.disabled=confirm.disabled = !approve.checked || !copy;};
  send.onclick=async()=>{
    if(!valid()||busy||!payload||!approve.checked||send.disabled)return;
    busy=true;
    const controls=[close,edit,approve,send,confirm];
    controls.forEach(c=>c.disabled=true);
    info.textContent="กำลังรอใบรับจากห้องเรียน…";
    try{
      const result=await deliver(payload,dest,token);
      if(!result.id||!result.seq)throw Error("ยังไม่พบใบรับ");
      busy=false;
      controls.forEach(c=>c.disabled=false);
      send.hidden=confirm.hidden=edit.hidden=true;
      approve.parentElement.hidden=true;
      close.textContent="เปิดประวัติการส่ง";
      get("packetTitle").textContent="ห้องเรียนรับงานแล้ว";
      info.textContent="รอบ "+result.seq+" · ใบรับ "+result.id;
      msg("รับงานแล้ว · รอบ "+result.seq);
      sessionStorage.removeItem("assignment5");
      modal.oncancel=e=>e.preventDefault();
      close.onclick=()=>{dismiss();location.href="room.html"};
    }catch(err){
      busy=false;
      controls.forEach(c=>c.disabled=false);
      send.textContent="ลองส่งซ้ำ";
      info.textContent="ยังยืนยันไม่ได้ · "+err.message+" · ลองซ้ำด้วยใบคำขอเดิม หรือเช็กประวัติในห้อง";
    }
  };
  review.onclick = async ()=>{
    if (review.disabled) return;
    review.disabled = true;
    get("chooseStep").hidden = true;
    info.textContent = "กำลังสร้างภาพในเครื่อง…";
    const ids = order(), images = [];
    try {
      const snapshot = ids.map(i=>structuredClone(pages[i]));
      if(snapshot.reduce((n,p)=>n+p.w*p.h,0)>18000000) throw Error("Too large");
      for (const [k,page] of snapshot.entries()) {
        const c = document.createElement("canvas");
        await render(page,c);
        if (!valid()) return;
        const url = c.toDataURL("image/png");
        if (!url.startsWith("data:image/png")) throw Error("Render failed");
        images.push(url);
        const btn = document.createElement("button"), img = new Image();
        img.src = url; img.alt = "";
        await img.decode();
        if (!valid()) return;
        btn.append(img,"หน้า "+(ids[k]+1));
        btn.onclick = ()=>btn.classList.toggle("large");
        proof.append(btn);
      }
      const blob = await exportSelectedPages(images);
      if (!valid()) return;
      copy = blob;
      if(dest)payload={task:dest.task,base:dest.base,key:crypto.randomUUID(),images};
      step(true);
      get("targetLabel").textContent = "ห้องจำลอง · "+target.value;
      info.textContent = ids.length+" หน้า · "+Math.ceil(blob.size/1024)+" KB · "+(dest?"ส่งเฉพาะภาพที่เห็น · ดาวน์โหลด PDF อย่างเดียวจะไม่ส่งงาน":"ภาพใน PDF เท่านั้น ยังไม่ได้ส่งให้ครู");
    } catch {
      if (!valid()) return;
      reset();
      info.textContent = "สร้างสำเนาไม่สำเร็จ ตรวจหน้าต้นฉบับหรือลองเลือกน้อยลง";
    }
  };
  confirm.onclick = ()=>{
    if (!valid() || !approve.checked || !copy || confirm.disabled) return;
    confirm.disabled = true;
    download(copy,"Fusco-pages.pdf");
    dismiss();
    msg("เริ่มดาวน์โหลด · ยังไม่ส่ง");
  };
  reset();
  modal.showModal();
}
