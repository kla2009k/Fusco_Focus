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
  fc.value.set_files(str(f));p.wait_for_timeout(550)
 c=b.new_context(viewport={'width':1366,'height':768});a=start(c);new(a)
 draw(a);a.click('#add');ready(a);draw(a)
 a.mouse.move(680,390)
 for _ in range(16):a.mouse.wheel(0,-120);a.wait_for_timeout(20)
 ready(a)
 print('PC wheel up:',a.locator('#position12').inner_text(),a.locator('.pdfSlot').count(),flush=True)
 assert a.locator('#position12').inner_text()=='1 / 2'
 for _ in range(16):a.mouse.wheel(0,120);a.wait_for_timeout(20)
 ready(a)
 assert a.locator('#position12').inner_text()=='2 / 2' and db(a)==[[1,1]]
 print('PASS two-way PC wheel across ordinary notebook pages with ink',flush=True)
 c.close()
 c=b.new_context();a=start(c)
 source=Path(tmp)/'worksheet.pdf'
 with fitz.open() as sample:
  for n in range(3):sample.new_page().insert_text((60,60),'Problem '+str(n+1))
  sample.save(source)
 with a.expect_file_chooser() as fc:a.click('#pdfBook')
 fc.value.set_files(str(source));ready(a);assert db(a)==[[0,0,0]]
 draw(a);a.reload();openbook(a);assert db(a)==[[1,0,0]]
 assert a.locator('.pdfSlot').count()==3
 a.click('#plus')
 zoom=a.locator('#fit').inner_text()
 h=a.locator('#sheet').bounding_box()['height']+16
 a.mouse.move(680,450);a.mouse.wheel(0,h)
 a.wait_for_selector('#position12:has-text("2 / 3")');ready(a)
 assert a.locator('#fit').inner_text()==zoom
 draw(a);assert db(a)==[[1,1,0]]
 a.locator('#scroll').evaluate('s=>s.scrollTop=s.scrollHeight')
 a.wait_for_selector('#position12:has-text("3 / 3")');ready(a)
 a.reload();openbook(a);assert db(a)==[[1,1,0]]
 assert a.locator('#position12').inner_text()=='3 / 3'
 a.set_viewport_size({'width':1600,'height':1000})
 for _ in range(6):a.click('#minus')
 a.mouse.move(800,500)
 for dy,expected in [(-2400,1),(2400,3)]:
  a.mouse.wheel(0,dy)
  a.wait_for_selector(f'#position12:has-text("{expected} / 3")');ready(a)
  assert a.locator('#position12').inner_text()==f'{expected} / 3'
 print('PASS PC zoomed-out PDF first and last page',flush=True)
 print('PASS continuous PDF wheel, zoom retained, per-page ink, last page and resume',flush=True)
 with a.expect_download() as dl:a.click('#export')
 result=Path(tmp)/'answer.pdf';dl.value.save_as(result)
 with fitz.open(result) as pdf:assert len(pdf)==3 and 'Problem 1' in pdf[0].get_text()
 print('PASS direct PDF notebook, ink, reload and export with no blank page',flush=True)
 c.close()
 c=b.new_context();a=start(c);new(a);z=start(c);openbook(z);draw(a);assert db(a)==[[1]]
 z.click('#mark');z.wait_for_timeout(450);print('Two-tab after stale star:',db(z),flush=True);assert db(z)==[[1]],'stale tab overwrote ink'
 z.wait_for_selector('#rescue');z.screenshot(path=ev/'conflict.png')
 with z.expect_download() as dl:z.click('#rescue button')
 f=Path(tmp)/'conflict.fusco';dl.value.save_as(f);assert json.loads(f.read_text('utf8'))['b']['pages'][0]['star']
 a.reload();openbook(a);assert db(a)==[[1]];print('PASS stale protected and copy downloadable')
 c.close()
 c=b.new_context();a=start(c);new(a)
 a.evaluate("""()=>{for(const k of ['add','put']){let orig=IDBObjectStore.prototype[k];IDBObjectStore.prototype[k]=function(...args){if(['books','versions'].includes(this.name))throw new DOMException('synthetic quota','QuotaExceededError');return orig.apply(this,args)}}}""")
 draw(a);assert db(a)==[[0]];a.wait_for_selector('#rescue')
 with a.expect_download() as dl:a.click('#rescue button')
 f=Path(tmp)/'new.fusco';dl.value.save_as(f)
 with a.expect_download() as dl:a.click('#export')
 out=Path(tmp)/'a.pdf';dl.value.save_as(out);assert a.is_visible('#rescue')
 with fitz.open(out) as pdf:assert len(pdf)==1 and pdf[0].get_drawings()
 print('PASS quota, PDF does not clear recovery');c.close()
 c=b.new_context();a=start(c);bad=json.loads(f.read_text('utf8'));bad['b']['pages'][0]['pdf']='nonexistent';badfile=Path(tmp)/'bad.fusco';badfile.write_text(json.dumps(bad),'utf8')
 importfile(a,badfile);assert db(a)==[];print('PASS missing PDF did not enter library')
 importfile(a,f);ready(a);assert db(a)==[[1]];draw(a);a.reload();openbook(a);assert db(a)==[[2]];print('PASS restore edit reload')
 a.click('#home');a.wait_for_selector('#create');a.click('#sample5');ready(a);a.screenshot(path=ev/'editor.png')
 with a.expect_download() as dl:a.click('#backup')
 sample=Path(tmp)/'sample.fusco';dl.value.save_as(sample);assert len(json.loads(sample.read_text('utf8'))['b']['pages'])==5
 print('PASS demo PDF pages + backup')
 c.close();c=b.new_context();a=start(c);importfile(a,sample);ready(a)
 assert len(db(a)[0])==5
 a.locator('aside button').nth(1).click();a.wait_for_timeout(850)
 with a.expect_download() as dl:a.click('#backup')
 second=Path(tmp)/'restored.fusco';dl.value.save_as(second)
 restored=json.loads(second.read_text('utf8'));assert len(restored['files'])==1 and restored['b']['i']==1
 print('PASS re-import and navigate to embedded PDF')
 c.close()
 for w,h in [(1366,850),(820,1100),(390,844)]:
  c=b.new_context(viewport=dict(width=w,height=h),has_touch=w<1000)
  p=c.new_page();p.set_default_timeout(9000)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(url);p.wait_for_selector('.availability:has-text("พร้อมเปิดออฟไลน์")')
  p.evaluate('document.fonts.ready')
  p.screenshot(path=ev/f'home-{w}.png',full_page=True)
  assert p.evaluate('document.body.scrollWidth<=innerWidth')
  p.click('#install');p.wait_for_selector('#installHelp[open]');p.click('#installHelp button')
  if w==1366:
   cd=c.new_cdp_session(p);cd.send('Page.enable')
   print('Manifest errors:',cd.send('Page.getAppManifest')['errors'],cd.send('Page.getInstallabilityErrors'))
   p.evaluate('''()=>{let e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=()=>window.called=true;e.userChoice=Promise.resolve({outcome:'dismissed'});window.dispatchEvent(e)}''')
   p.click('#install');assert p.evaluate('window.called')
   p.click('#install');p.wait_for_selector('#installHelp[open]');p.click('#installHelp button')
  assert p.evaluate(r'''async()=>{let c=await caches.open((await caches.keys()).find(k=>k.startsWith("fusco-unified-")));return (await c.keys()).every(r=>!/^\/(api|student|teacher|join|classroom)/.test(new URL(r.url).pathname))}''')
  c.set_offline(True);p.reload();
  p.click('.join');p.wait_for_selector('h2:has-text("ห้องเรียนต้อง")');p.goto(url);
  p.click('a[href="/notes/"]');p.wait_for_selector('#create')
  p.screenshot(path=ev/f'library-{w}.png',full_page=True)
  p.click('#create');assert p.locator('#title').bounding_box()['width']>140;p.click('#cancelNew')
  print(w,'offline library width',p.evaluate('document.documentElement.scrollWidth'))
  p.click('#sample5');ready(p);assert len(db(p)[0])==5
  p.screenshot(path=ev/f'demo-{w}.png')
  p.reload();openbook(p);assert len(db(p)[0])==5
  print('PASS offline home, install guide, library, sample, reload',w,flush=True)
  c.close()
 c=b.new_context();p=start(c);p.evaluate('navigator.serviceWorker.ready.then(()=>true)');c.set_offline(True);new(p);draw(p)
 for key,count in [('Control+z',0),('Control+Shift+z',1)]:
  p.keyboard.press(key);p.wait_for_timeout(400);assert db(p)==[[count]]
 p.reload();openbook(p);assert db(p)==[[1]]
 print('PASS offline create, ink, undo redo and reload')
 c.close();b.close();srv.shutdown();assert not errors,errors
