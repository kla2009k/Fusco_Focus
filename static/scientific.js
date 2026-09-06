import {$, modal} from './ui.js';
import {evaluate} from './math.js';

let answer=0, mode='DEG', history=[];
export function calculator() {
  const keys=['sin','cos','tan','(',')','asin','acos','atan','π','e','log','ln','√','^','!','7','8','9','÷','AC','4','5','6','×','⌫','1','2','3','−','%','0','.','Ans','+','='];
  modal('เครื่องคิดเลขวิทยาศาสตร์', `<div class="calculator scientific"><div class="calc-mode"><span>SCIENTIFIC</span><button class="button small" id="angle-mode">${mode}</button></div><label for="calc-expression">นิพจน์คำนวณ</label><input id="calc-expression" autocomplete="off" spellcheck="false" maxlength="400" placeholder="เช่น sin(30) + 2^3"><div class="calculator-display" id="calc-display" role="status">0</div><div class="calc-grid">${keys.map(k=>`<button data-calc="${k}" class="${k==='='?'equals':['+','−','×','÷'].includes(k)?'operator':''}" aria-label="${k==='⌫'?'ลบตัวอักษรล่าสุด':k}">${k}</button>`).join('')}</div><p class="mini-help">DEG = องศา · RAD = เรเดียน · ใช้ × ระหว่างวงเล็บ · Enter คำนวณ</p><details class="calc-history"><summary>ประวัติการคำนวณ</summary><div id="calc-history"></div></details></div>`);
  const input=$('#calc-expression');let completed=false;
  const renderHistory=()=>{const host=$('#calc-history');host.replaceChildren();for(const item of history){const b=document.createElement('button');b.className='text-button';b.textContent=`${item.expression} = ${item.result} (${item.mode})`;b.onclick=()=>{input.value=item.expression;mode=item.mode;$('#angle-mode').textContent=mode;completed=false;input.focus();};host.append(b);}};
  $('#angle-mode').onclick=()=>{mode=mode==='DEG'?'RAD':'DEG';$('#angle-mode').textContent=mode;};
  const calculate=()=>{try{const expression=input.value;answer=evaluate(expression,mode,answer);const result=String(Number(answer.toPrecision(12)));$('#calc-display').textContent=result;history.unshift({expression,result,mode});history=history.slice(0,10);renderHistory();completed=true;}catch(error){$('#calc-display').textContent=error.message;}};
  input.oninput=()=>completed=false;
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();calculate();}};
  document.querySelectorAll('[data-calc]').forEach(b=>b.onclick=()=>{
    const key=b.dataset.calc;
    if(key==='='){calculate();return;}
    if(key==='AC'){input.value='';$('#calc-display').textContent='0';completed=false;input.focus();return;}
    if(completed && key!=='⌫'){input.value=['+','−','×','÷','^','%','!'].includes(key)?String(answer):'';completed=false;}
    input.focus();
    const start=input.selectionStart,end=input.selectionEnd;
    if(key==='⌫')input.setRangeText('',start===end?Math.max(0,start-1):start,end,'end');
    else {const value=key==='√'?'sqrt(':['sin','cos','tan','asin','acos','atan','log','ln'].includes(key)?key+'(':key;if(input.value.length+value.length<=400)input.setRangeText(value,start,end,'end');}
    completed=false;
  });
  renderHistory();input.focus();
}
