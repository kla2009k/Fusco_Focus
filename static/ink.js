export function paintStrokes(canvas, strokes) {
  const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);
  for(const s of strokes){
    ctx.save();ctx.globalAlpha=s.tool==='highlight'?0.28:1;
    ctx.strokeStyle=s.color;ctx.fillStyle=s.color;ctx.lineWidth=s.width;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
    if(s.points.length===1){ctx.arc(...s.points[0],s.width/2,0,Math.PI*2);ctx.fill();}
    else {ctx.moveTo(...s.points[0]);for(const p of s.points.slice(1))ctx.lineTo(...p);ctx.stroke();}
    ctx.restore();
  }
}
export function paintPaper(canvas,paper,image=null) {
  const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#fffefa';ctx.fillRect(0,0,800,480);
  if(paper==='worksheet' && image){const scale=Math.min(800/image.width,480/image.height);ctx.drawImage(image,(800-image.width*scale)/2,0,image.width*scale,image.height*scale);return;}
  ctx.strokeStyle='#dce4df';ctx.fillStyle='#c4d2c9';ctx.lineWidth=0.7;
  if(paper==='dots'){for(let x=24;x<800;x+=24)for(let y=24;y<480;y+=24){ctx.beginPath();ctx.arc(x,y,1,0,Math.PI*2);ctx.fill();}}
  if(paper==='lined'||paper==='grid'){ctx.beginPath();for(let y=24;y<480;y+=24){ctx.moveTo(0,y);ctx.lineTo(800,y);}if(paper==='grid')for(let x=24;x<800;x+=24){ctx.moveTo(x,0);ctx.lineTo(x,480);}ctx.stroke();}
}
export async function loadWorksheet(source) {
  if(!source)return null;
  const image=new Image();image.src=source;await image.decode();return image;
}
function distance(p,a,b) {
  const dx=b[0]-a[0],dy=b[1]-a[1],length=dx*dx+dy*dy;
  const t=length?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length)):0;
  return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);
}
export function notebook(canvas, initial, onChange, isLocked, options={}) {
  let strokes=structuredClone(initial),current=null,mode='pen',color='#244b40',width=3,active=null,penOnly=false;
  let undo=[],redo=[],frame=null,total=strokes.reduce((n,s)=>n+s.points.length,0),before=null;
  const redraw=()=>{frame=null;paintStrokes(canvas,strokes);};
  const schedule=()=>{if(frame===null)frame=requestAnimationFrame(redraw);};
  const point=e=>{const r=canvas.getBoundingClientRect();return [Math.round(Math.max(0,Math.min(800,(e.clientX-r.left)*800/r.width))*10)/10,Math.round(Math.max(0,Math.min(480,(e.clientY-r.top)*480/r.height))*10)/10];};
  const remember=()=>{undo.push(before??structuredClone(strokes));if(undo.length>30)undo.shift();redo=[];};
  const erase=p=>{strokes=strokes.filter(s=>!s.points.some((q,i)=>distance(p,q,s.points[i+1]||q)<12+s.width/2));schedule();};
  canvas.onpointerdown=e=>{
    if(isLocked()||e.button!==0||active!==null||mode==='hand'||(penOnly&&e.pointerType==='touch'))return;
    if(mode!=='erase'&&(strokes.length>=1200||total>=34000||options.full?.())){options.limit?.();return;}
    e.preventDefault();active=e.pointerId;canvas.setPointerCapture(active);before=structuredClone(strokes);
    if(mode==='erase')erase(point(e));else{current={color,width:mode==='highlight'?Math.min(40,Math.max(16,width*3)):width,tool:mode,points:[point(e)]};strokes.push(current);total++;schedule();}
  };
  canvas.onpointermove=e=>{
    if(active!==e.pointerId||isLocked())return;
    const samples=e.getCoalescedEvents?.();
    for(const sample of samples?.length?samples:[e]){
      const p=point(sample);
      if(mode==='erase'){erase(p);continue;}
      if(!current)continue;
      if(current.tool==='line'){current.points=[current.points[0],p];schedule();continue;}
      if(Math.hypot(p[0]-current.points.at(-1)[0],p[1]-current.points.at(-1)[1])>0.6&&current.points.length<3000&&total<34000&&!options.full?.()) {current.points.push(p);total++;schedule();}
    }
  };
  const finish=e=>{if(e.pointerId!==active)return;active=null;current=null;remember();before=null;total=strokes.reduce((n,s)=>n+s.points.length,0);redraw();onChange();};
  canvas.onpointerup=e=>{
    if(active===e.pointerId)canvas.onpointermove(e);
    finish(e);
  };canvas.onpointercancel=finish;canvas.onlostpointercapture=finish;
  redraw();
  return {get strokes(){return structuredClone(strokes);},get count(){return total;},get canUndo(){return undo.length>0;},get canRedo(){return redo.length>0;},
    setMode(v){mode=v;canvas.style.touchAction=v==='hand'||penOnly?'pan-x pan-y':'none';canvas.style.cursor=v==='hand'?'grab':v==='erase'?'cell':'crosshair';},
    setColor(v){color=v;},setWidth(v){width=v;},setPenOnly(v){penOnly=v;this.setMode(mode);},
    undo(){if(isLocked()||active!==null||!undo.length)return;redo.push(strokes);strokes=undo.pop();total=strokes.reduce((n,s)=>n+s.points.length,0);redraw();onChange();},
    redo(){if(isLocked()||active!==null||!redo.length)return;undo.push(strokes);strokes=redo.pop();total=strokes.reduce((n,s)=>n+s.points.length,0);redraw();onChange();},
    clear(){if(isLocked()||!strokes.length)return;remember();strokes=[];total=0;redraw();onChange();},
    destroy(){if(active!==null)finish({pointerId:active});if(frame!==null)cancelAnimationFrame(frame);canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=null;}
  };
}
