from pathlib import Path
import json,sys,threading,tempfile,logging,fitz
from playwright.sync_api import sync_playwright
from werkzeug.serving import make_server
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from app import create_app
ev=Path('artifacts')
ev.mkdir(exist_ok=True)
logging.getLogger('werkzeug').setLevel(logging.ERROR)
with sync_playwright() as pw,tempfile.TemporaryDirectory() as tmp:
 srv=make_server('127.0.0.1',0,create_app({'DATABASE':str(Path(tmp)/'school.db'),'TESTING':True}),threaded=True)
 threading.Thread(target=srv.serve_forever,daemon=True).start()
 b=pw.chromium.launch();url='http://127.0.0.1:'+str(srv.server_port);app=url+'/notes/'
 errors=[]
 def start(c):
  p=c.new_page();p.set_default_timeout(6000);p.on('pageerror',lambda e:errors.append(str(e)));p.goto(app);p.wait_for_selector('#create');return p
 def ready(p):
  p.wait_for_selector('#live');p.wait_for_selector("#share:enabled",state="attached");p.wait_for_timeout(320)
 def new(p):
  p.click('#create');p.fill('#title','แคลคูลัส ๑ • การทบทวน');p.click('#newbook button.primary');ready(p)
 def openbook(p):
  p.locator('article button').first.click();ready(p)
 def draw(p):
  r=p.locator('#live').bounding_box();p.mouse.move(r['x']+35,r['y']+105);p.mouse.down();p.mouse.move(r['x']+155,r['y']+125,steps=10);p.mouse.up();p.wait_for_timeout(420)
 def db(p):return p.evaluate("""async()=>{let d=new Dexie('FuscoPersonal2');await d.open();let v=(await d.table('books').toArray()).map(b=>b.pages.map(p=>p.objects.length));d.close();return v}""")
 def importfile(p,f):
  with p.expect_file_chooser() as fc:p.click('#restore')
  fc.value.set_files(str(f))
 def book(p):
  return p.evaluate("""async()=>{let d=new Dexie('FuscoPersonal2');await d.open();let rows=await d.table('books').toArray();d.close();if(rows.length!==1)throw Error('count');return rows[0]}""")
 def mark(p):
  p.locator('#mark').evaluate('el=>el.click()');p.wait_for_timeout(450)
 def check(v,ink,star):
  page=v['pages'][0]
  assert len(page['objects'])==ink and bool(page.get('star'))==star,(ink,star,page.get('star'),len(page['objects']))
 ctx=b.new_context();p=start(ctx);new(p);draw(p);old=book(p)
 p.evaluate("""()=>{window.blocked=true;window.failed=0;for(let k of ['add','put']){
 const orig=IDBObjectStore.prototype[k];IDBObjectStore.prototype[k]=function(...args){
 if(window.blocked){window.failed++;throw new DOMException('mock','QuotaExceededError')}
 return orig.apply(this,args)}}}""")
 draw(p);p.wait_for_selector('#rescue');assert p.evaluate('failed') and book(p)==old
 triggered=[]
 def cancel(dialog):
  triggered.append(dialog.type);dialog.dismiss()
 p.on('dialog',cancel)
 p.close(run_before_unload=True);p.wait_for_timeout(400)
 assert triggered==['beforeunload'] and not p.is_closed()
 print('PASS close warning')
 p.click('#home');p.wait_for_timeout(300);assert p.is_visible('#live')
 for btn,name in [('#export','work.pdf'),('#backup','work.fusco')]:
  with p.expect_download(timeout=15000) as dl:p.click(btn)
  f=Path(tmp)/name;dl.value.save_as(f);p.wait_for_timeout(350)
  print(name,f.stat().st_size,p.inner_text('#status'),p.is_visible('#rescue'),flush=True)
  assert p.is_visible('#rescue') and book(p)==old
  assert "ยังไม่บันทึก" in p.inner_text("#status")
  if btn=='#export':
   with fitz.open(f) as pdf:assert len(pdf)==1 and pdf[0].get_pixmap().width>0
  else:
   copy=json.loads(f.read_text('utf8'))['b'];check(copy,2,False)
   fresh=b.new_context();q=start(fresh);importfile(q,f);ready(q);assert book(q)['pages']==copy['pages'];fresh.close()
 p.evaluate('window.blocked=false');mark(p);p.wait_for_selector('#rescue',state='hidden')
 p.reload();openbook(p);check(book(p),2,True);assert not errors,errors
 print('PASS retry on next edit, reload 2 strokes + star')
 b.close();srv.shutdown()
