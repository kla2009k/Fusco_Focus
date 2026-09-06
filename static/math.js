// A bounded arithmetic parser. Never execute expressions as JavaScript.
export function evaluate(source, mode = 'DEG', answer = 0) {
  if(typeof source !== 'string' || source.length > 400) throw Error('นิพจน์ยาวเกินไป');
  const input = source.replaceAll('×','*').replaceAll('÷','/').replaceAll('−','-').replaceAll('π','pi');
  const tokens = input.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|[A-Za-z]+|[^\s]/g) || [];
  let i = 0;
  const fail = () => { throw Error('ตรวจสอบนิพจน์และวงเล็บอีกครั้ง'); };
  const finite = n => { if(!Number.isFinite(n)) throw Error('ค่านอกขอบเขตจำนวนจริง หรือหารด้วยศูนย์'); return n; };
  const angle = n => mode === 'DEG' ? n*Math.PI/180 : n;
  const inverse = n => mode === 'DEG' ? n*180/Math.PI : n;
  const functions = {sin:n=>Math.sin(angle(n)),cos:n=>Math.cos(angle(n)),tan:n=>{
    if(Math.abs(Math.cos(angle(n)))<1e-14) throw Error('tan ไม่กำหนดที่มุมนี้');
    return Math.tan(angle(n));
  },asin:n=>inverse(Math.asin(n)),acos:n=>inverse(Math.acos(n)),atan:n=>inverse(Math.atan(n)),sqrt:Math.sqrt,log:Math.log10,ln:Math.log,abs:Math.abs,exp:Math.exp};
  function primary() {
    const t=tokens[i++]; let value;
    if(t==='(') {value=sum();if(tokens[i++]!==')')fail();}
    else if(t==='pi') value=Math.PI;
    else if(t==='e') value=Math.E;
    else if(t==='Ans') value=answer;
    else if(Object.hasOwn(functions,t)) {if(tokens[i++]!=='(')fail();const n=sum();if(tokens[i++]!==')')fail();value=functions[t](n);}
    else if(t && /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/.test(t)) value=Number(t);
    else fail();
    while(tokens[i]==='!' || tokens[i]==='%') {
      if(tokens[i++]==='%') value/=100;
      else {if(!Number.isInteger(value)||value<0||value>170)throw Error('แฟกทอเรียลใช้จำนวนเต็ม 0 ถึง 170');let n=1;for(let j=2;j<=value;j++)n*=j;value=n;}
    }
    return finite(value);
  }
  function power() {let n=primary();if(tokens[i]==='^'){i++;n=finite(n**unary());}return n;}
  function unary() {if(tokens[i]==='+'){i++;return unary();}if(tokens[i]==='-'){i++;return -unary();}return power();}
  function product() {let n=unary();while(tokens[i]==='*'||tokens[i]==='/'){const op=tokens[i++],b=unary();n=finite(op==='*'?n*b:n/b);}return n;}
  function sum() {let n=product();while(tokens[i]==='+'||tokens[i]==='-'){const op=tokens[i++],b=product();n=finite(op==='+'?n+b:n-b);}return n;}
  const result=sum();if(i!==tokens.length)fail();return finite(result);
}
