// Cloudflare Pages advanced mode. The notebook is static. Classroom requests only go
// to the single configured HTTPS origin. Preview deployments can leave it unset.
export default {
  async fetch(request, env) {
    const url=new URL(request.url);
    if(!/^\/(api|student|teacher|join|classroom)(\/|$)/.test(url.pathname))
      return env.ASSETS.fetch(request);
    const unavailable=()=>url.pathname.startsWith('/api/')
      ?Response.json({error:'ห้องเรียนยังไม่พร้อม กรุณาลองอีกครั้ง'},{status:503,headers:{'Cache-Control':'no-store'}})
      :new Response('<!doctype html><html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Fusco</title><h2>ห้องเรียนยังไม่พร้อม</h2><a href="/notes/">จดในสมุดส่วนตัว</a></html>',
        {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
    try {
      const upstream=new URL(env.FOCUS_ORIGIN);
      if(upstream.protocol!=='https:'||upstream.origin===url.origin||upstream.username||upstream.password)return unavailable();
      upstream.pathname=url.pathname;
      upstream.search=url.search;
      const headers=new Headers();
      for(const name of ['content-type','origin','x-fusco-focus','accept']){
        if(request.headers.has(name))headers.set(name,request.headers.get(name));
      }
      const session=(request.headers.get('cookie')||'').split(';').map(v=>v.trim()).filter(v=>/^ff_(teacher|student)_[A-Z0-9]{6}=/.test(v));
      if(session.length)headers.set('cookie',session.join('; '));
      const response=await fetch(upstream,{method:request.method,headers,body:request.body,redirect:'manual'});
      if(response.status>=300&&response.status<400)return unavailable();
      return response;
    } catch {return unavailable();}
  }
};
