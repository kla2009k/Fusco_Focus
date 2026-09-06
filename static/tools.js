import {$, bindForm, modal} from './ui.js';

export function calculator() {
  modal('เครื่องคิดเลข', '<div class="calculator"><div class="calculator-display" id="calc-display" role="status">0</div><div class="calc-grid">'+['AC','±','%','÷','7','8','9','×','4','5','6','−','1','2','3','+','⌫','0','.','='].map(k=>`<button class="${['÷','×','−','+'].includes(k)?'operator':k==='='?'equals':''}" data-calc="${k}" aria-label="${k==='⌫'?'ลบตัวเลขล่าสุด':k}">${k}</button>`).join('')+'</div><p class="muted">คำนวณตามลำดับการกด · เครื่องมือภายในห้องเรียน</p></div>');
  let display='0', stored=null, operator=null, fresh=false;
  const result = () => { const a=stored,b=Number(display); return operator==='+'?a+b:operator==='−'?a-b:operator==='×'?a*b: b===0?NaN:a/b; };
  const show = value => { display=Number.isFinite(value)?String(Number(value.toPrecision(12))):'คำนวณไม่ได้'; };
  document.querySelectorAll('[data-calc]').forEach(button=>button.onclick=()=>{
    const key=button.dataset.calc;
    if(key==='AC'){display='0';stored=null;operator=null;fresh=false;}
    else if(/^[0-9.]$/.test(key)){
      if(fresh || display==='คำนวณไม่ได้'){display='0';fresh=false;}
      if(key==='.'&&!display.includes('.'))display+='.';
      else if(key!=='.'&&display.length<14)display=display==='0'?key:display+key;
    } else if(key==='⌫'){display=display.length>1?display.slice(0,-1):'0';if(display==='-')display='0';}
    else if(key==='±')show(-Number(display));
    else if(key==='%')show(Number(display)/100);
    else if(key==='='){if(operator!==null){show(result());operator=null;stored=null;fresh=true;}}
    else {if(operator!==null&&!fresh)show(result());stored=Number(display);operator=key;fresh=true;}
    $('#calc-display').textContent=display;
  });
}

export function arithmeticGame() {
  modal('ฝึกคิดเลข · 5 ข้อสั้น ๆ', '<p class="game-note">ฝึกทบทวนในห้องเรียน ครูเห็นว่าคุณเปิดหน้าฝึกคิดเลข คะแนนนี้ไม่ใช่คะแนนส่งครู</p><div id="game-body"></div>');
  let step=0, score=0;
  const question=()=>{
    if(step===5){$('#game-body').innerHTML=`<div class="game-question">${score} / 5</div><p class="game-score">ฝึกครบแล้ว เก็บความเก่งเพิ่มอีกนิด!</p><button class="button primary full" id="play-again">ฝึกอีกรอบ</button>`;$('#play-again').onclick=()=>{step=0;score=0;question();};return;}
    const a=2+Math.floor(Math.random()*11), b=2+Math.floor(Math.random()*11), multiply=step%2===1;
    const answer=multiply?a*b:a+b;
    $('#game-body').innerHTML=`<div class="game-score">ข้อ ${step+1} / 5 · ถูก ${score} ข้อ</div><div class="game-question">${a} ${multiply?'×':'+'} ${b}</div><form id="game-form"><label>คำตอบของคุณ<input name="answer" type="number" inputmode="numeric" required autofocus></label><button class="button primary full" type="submit">ตรวจคำตอบ</button></form><p id="game-feedback" class="game-feedback" role="status"></p>`;
    bindForm($('#game-form'), async data=>{
      const correct=Number(data.answer)===answer;if(correct)score++;step++;
      $('#game-form').hidden=true;$('#game-feedback').textContent=correct?'ถูกต้อง! ทำได้ดีเลย':`คำตอบคือ ${answer} ลองข้อต่อไปกัน`;
      const next=document.createElement('button');next.className='button full';next.textContent=step===5?'ดูผลการฝึก':'ข้อต่อไป';next.onclick=question;$('#game-body').append(next);next.focus();
    });
  };
  question();
}
