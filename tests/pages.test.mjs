import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../pages.mjs';
test('Pages isolates personal files, classroom cookies and unavailable backend',async()=>{
  const env={ASSETS:{fetch:async()=>new Response('personal')}};
  const call=(path,options)=>worker.fetch(new Request('https://school.example'+path,options),env);
  assert.equal(await (await call('/notes/')).text(),'personal');
  assert.equal((await call('/classroom')).status,503);
  env.FOCUS_ORIGIN='https://backend.example';
  const previous=globalThis.fetch;
  try {
    globalThis.fetch=async(url,options)=>Response.json({url:url.href,session:options.headers.get('cookie'),origin:options.headers.get('origin'),mode:options.redirect});
    const r=await call('/api/student/ABC234?light=1',{headers:{origin:'https://school.example',cookie:'private=other; ff_student_ABC234=test'}});
    assert.deepEqual(await r.json(),{url:'https://backend.example/api/student/ABC234?light=1',session:'ff_student_ABC234=test',origin:'https://school.example',mode:'manual'});
  } finally {globalThis.fetch=previous;}
});
