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
 for mode in ['ink','star','cover','stale-cover']:
  ctx=b.new_context();a=start(ctx);new(a);draw(a);q=start(ctx)
  if mode in ['ink','star']:openbook(q)
  original=book(a)
  if mode in ['ink','stale-cover']:draw(a)
  if mode=='star':mark(a)
  saved=book(a)
  if 'cover' in mode:
   notices=[];answers=iter(['Physics 6','Term 2','#163456'])
   def handle(d):
    if d.type=='prompt':d.accept(next(answers))
    else:notices.append(d.message);d.dismiss()
   q.on('dialog',handle)
   q.locator('article button').last.click();q.wait_for_timeout(500)
   if mode=='stale-cover':
    assert notices and book(a)==saved
    check(saved,2,False);print(mode,'PASS rejected stale metadata',flush=True);ctx.close();continue
   saved=book(q)
   assert (saved['name'],saved['folder'],saved['cover'])==('Physics 6','Term 2','#163456')
   q=a
  if mode=='ink':mark(q)
  else:draw(q)
  q.wait_for_selector('#rescue',state='visible')
  assert book(q)==saved
  check(saved,2 if mode=='ink' else 1,mode=='star')
  with q.expect_download() as dl:q.locator('#rescue button').first.click()
  f=Path(tmp)/(mode+'.fusco');dl.value.save_as(f)
  copy=json.loads(f.read_text('utf8'))['b'];check(copy,1 if mode=='ink' else 2,mode=='ink')
  assert copy['pages'][0]['objects'][:1]==original['pages'][0]['objects']
  fresh=b.new_context();r=start(fresh);importfile(r,f);ready(r)
  r.reload();openbook(r);assert book(r)['pages']==copy['pages']
  reader=start(ctx);openbook(reader);assert book(reader)['pages']==saved['pages']
  assert book(reader)['name']==saved['name']
  print(mode,'PASS winner persisted; conflict copy restored and reopened; warning remains:',q.locator('#rescue').is_visible(),flush=True)
  fresh.close();ctx.close()
 assert not errors,errors
 b.close();srv.shutdown()
