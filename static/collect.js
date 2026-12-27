import {getStroke} from '/notes/v/index.mjs';
// A deliberate, local snapshot. No student id, room credential or presence record travels with it.
const dependencies = new Map();
function loadLibrary(file, key) {
  if (window[key]) return Promise.resolve(window[key]);
  if (!dependencies.has(key)) dependencies.set(key,new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='/notes/v/'+file;
    script.onload=()=>resolve(window[key]);
    script.onerror=()=>{dependencies.delete(key);reject(Error(file));};
    document.head.append(script);
  }));
  return dependencies.get(key);
}

export async function collect({title,instructions,image,text,pages,feedback,score,maxPoints=10,subject}) {
  const [F,Dexie]=await Promise.all([loadLibrary('index.min.js','fabric'),loadLibrary('dexie.min.js','Dexie')]);
  const id=()=>crypto.randomUUID();
  const book={id:id(),name:title,folder:'ทบทวน / '+subject,cover:'#23584c',
    i:0,revision:0,updated:Date.now(),pages:[]};
  // Typeset Thai paragraphs as editable boxes. Split long answers across pages.
  await document.fonts.ready;
  const section=(caption,body)=>{
    if(!body)return;
    const box=new F.Textbox(caption+'\n'+body,{left:40,top:42,width:706,fontFamily:'Thai',
      fontSize:22,fill:'#203e34',splitByGrapheme:true,lineHeight:1.45});
    if(box.height>1000){
      const chars=Array.from(body), half=Math.floor(chars.length/2);
      if(!half) throw Error('layout');
      section(caption,chars.slice(0,half).join(''));
      section(caption+' (ต่อ)',chars.slice(half).join(''));
      return;
    }
    book.pages.push({id:id(),w:794,h:1123,paper:'blank',objects:[box.toObject()]});
  };
  section(title,[instructions,score!=null?'คะแนน '+score+'/'+maxPoints:'',feedback?'ความคิดเห็นจากครู: '+feedback:''].filter(Boolean).join('\n\n')||'ใบงาน');
  if(image){
    const obj=await F.FabricImage.fromURL(image);
    const scale=Math.min(800/obj.width,480/obj.height);
    obj.set({scaleX:scale,scaleY:scale,left:(800-obj.width*scale)/2,top:0});
    const original=obj.toObject();
    if(!pages.some(p=>p.paper==='worksheet')) book.pages.push({id:id(),w:800,h:480,paper:'blank',objects:[original]});
    for(const page of pages)if(page.paper==='worksheet')page.background=original;
  }
  section('คำตอบและวิธีทำ',text);
  for(const page of pages){
    const objects=page.background?[page.background]:[];
    for(const s of page.strokes){
      const pointsRaw=s.points.map(([x,y])=>[x,y,0.5]);
      const outline=getStroke(pointsRaw,{size:s.width,thinning:0,streamline:0,smoothing:0,simulatePressure:false,last:true});
      const obj=new F.Path('M'+outline.map(xy=>xy.join(' ')).join('L')+'Z',{
        fill:s.color,strokeWidth:0,opacity:s.tool==='highlight'?0.28:1
      });
      Object.assign(obj,{pointsRaw,base:s.width,kind:s.tool==='highlight'?'ไฮไลต์':'ปากกา'});
      objects.push(obj.toObject(['pointsRaw','base','kind']));
    }
    book.pages.push({id:id(),w:800,h:480,paper:({lined:'line',dots:'dot',grid:'grid'})[page.paper]||'blank',objects});
  }
  const db=new Dexie('FuscoPersonal2');
  db.version(1).stores({books:'id,updated',versions:'++key,book',files:'id'});
  try{await db.books.add(book);}finally{db.close();}
  return book.id;
}
