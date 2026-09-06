export function paintStrokes(canvas, strokes) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for(const stroke of strokes) drawStroke(ctx, stroke);
}
function drawStroke(ctx, stroke) {
  ctx.strokeStyle = stroke.color; ctx.fillStyle = stroke.color; ctx.lineWidth = stroke.width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if(stroke.points.length === 1) { ctx.beginPath(); ctx.arc(...stroke.points[0], stroke.width/2, 0, Math.PI*2); ctx.fill(); return; }
  ctx.beginPath(); ctx.moveTo(...stroke.points[0]);
  for(const point of stroke.points.slice(1)) ctx.lineTo(...point);
  ctx.stroke();
}
export function notebook(canvas, initial, onChange, isLocked) {
  let strokes = structuredClone(initial), current = null, mode = 'pen', color = '#244b40', width = 3, activePointer = null;
  let undoStack = [];
  const redraw = () => paintStrokes(canvas, strokes);
  const point = event => { const rect = canvas.getBoundingClientRect(); return [Math.round(Math.max(0,Math.min(800,(event.clientX-rect.left)*800/rect.width))*10)/10, Math.round(Math.max(0,Math.min(480,(event.clientY-rect.top)*480/rect.height))*10)/10]; };
  const erase = p => { strokes = strokes.filter(s => !s.points.some(q => Math.hypot(q[0]-p[0],q[1]-p[1])<18)); redraw(); };
  canvas.onpointerdown = event => {
    if(isLocked() || event.button !== 0 || activePointer !== null) return;
    if(strokes.length >= 1200 || strokes.reduce((n,s)=>n+s.points.length,0) >= 34000) return;
    event.preventDefault(); activePointer = event.pointerId; canvas.setPointerCapture(event.pointerId);
    undoStack.push(structuredClone(strokes)); if(undoStack.length > 20) undoStack.shift();
    if(mode==='erase') erase(point(event));
    else { current = {color,width,points:[point(event)]}; strokes.push(current); redraw(); }
  };
  canvas.onpointermove = event => {
    if(activePointer !== event.pointerId || isLocked()) return;
    if(mode==='erase') { erase(point(event)); return; }
    const p = point(event), last = current.points.at(-1);
    if(Math.hypot(p[0]-last[0],p[1]-last[1]) > 1.5 && current.points.length < 3000) { current.points.push(p); redraw(); }
  };
  const finish = event => { if(event.pointerId !== activePointer) return; current=null; activePointer=null; onChange(); };
  canvas.onpointerup = finish; canvas.onpointercancel = finish; canvas.onlostpointercapture = finish;
  redraw();
  return {get strokes(){return structuredClone(strokes);}, setMode(value){mode=value;}, setColor(value){color=value;}, setWidth(value){width=value;},
    undo(){if(isLocked())return; if(undoStack.length){strokes=undoStack.pop();redraw();onChange();}},
    clear(){if(isLocked()||!strokes.length)return;undoStack.push(structuredClone(strokes));strokes=[];redraw();onChange();},
    destroy(){canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=null;}
  };
}
