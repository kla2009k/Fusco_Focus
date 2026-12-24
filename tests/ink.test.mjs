import test from 'node:test';
import assert from 'node:assert/strict';
import {notebook} from '../static/ink.js';
test('classroom captures a pen-up endpoint without intermediate move events',()=>{
  const ctx=new Proxy({},{get:()=>()=>{}});
  const canvas={getContext:()=>ctx,width:800,height:480,setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0,width:800,height:480})};
  global.requestAnimationFrame=()=>1;
  const ink=notebook(canvas,[],()=>{},()=>false);
  const sample=(x,y)=>({pointerId:3,pointerType:'pen',button:0,preventDefault(){},clientX:x,clientY:y});
  canvas.onpointerdown(sample(2,4));
  canvas.onpointerup(sample(66,72));
  assert.deepEqual(ink.strokes[0].points,[[2,4],[66,72]]);
});
