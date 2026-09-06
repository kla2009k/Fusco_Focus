import {$, bindForm, modal} from './ui.js';

export {calculator} from './scientific.js';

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
