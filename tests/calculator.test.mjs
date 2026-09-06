import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate} from '../static/math.js';

test('scientific expressions respect precedence, powers, and unary minus', () => {
  for (const [input, expected] of [['2+3*4',14],['(2+3)*4',20],['2^3^2',512],['-2^2',-4],['2^-2',0.25],['5!',120],['200*10%',20],['sqrt(81)+log(100)',11],['ln(e)',1],['1e-3*1000',1]]) assert.ok(Math.abs(evaluate(input)-expected)<1e-10,input);
});
test('angle mode and previous answer are explicit', () => {
  assert.ok(Math.abs(evaluate('sin(30)')-0.5)<1e-12);
  assert.ok(Math.abs(evaluate('sin(pi/2)', 'RAD')-1)<1e-12);
  assert.ok(Math.abs(evaluate('asin(0.5)')-30)<1e-10);
  assert.equal(evaluate('Ans*2','DEG',7),14);
});
test('invalid expressions, undefined domains and code are rejected', () => {
  for (const input of ['1/0','sqrt(-1)','log(0)','tan(90)','3.2!','171!','2+','sin()','alert(1)','globalThis','2(3)','2..3','1e999']) assert.throws(()=>evaluate(input),undefined,input);
});
