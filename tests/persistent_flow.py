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
 out=Path(sys.argv[1] if len(sys.argv)>1 else 'artifacts').resolve()
 ev=out/'evidence';ev.mkdir(exist_ok=True)
 def launch():
  ctx=pw.chromium.launch_persistent_context(str(Path(tmp)/'profile'),viewport={'width':1440,'height':1060})
  tab=start(ctx);tab.set_default_timeout(24000)
  return ctx,tab
 c,a=launch()
 def shot(n):
  a.wait_for_timeout(450);a.screenshot(path=ev/(n+'.png'))
 def take(n,btn='#backup'):
  with a.expect_download(timeout=30000) as dl:a.click(btn)
  f=ev/n;dl.value.save_as(f)
  if btn=='#backup':return json.loads(f.read_text('utf8'))
 def line(*pts):
  r=a.locator('#live').bounding_box()
  for i,(x,y) in enumerate(pts):
   a.mouse.move(r['x']+x,r['y']+y,steps=5 if i else 1)
   if not i:a.mouse.down()
  a.mouse.up()
 def home():
  a.click('#home');a.wait_for_selector('#create')
 def pdfbook(name):
  with a.expect_file_chooser() as fc:a.click('#pdfBook')
  fc.value.set_files(str(out/'inputs'/name));ready(a)
 a.fill('#title','Calculus I • อนุพันธ์');a.click('#newbook button.primary');ready(a)
 line((90,150),(106,181),(113,170));line((94,182),(119,151))
 line((123,139),(130,134),(136,139),(123,149),(137,149))
 line((153,161),(180,161));line((153,171),(180,171))
 line((192,150),(191,168),(216,168));line((207,145),(207,183))
 a.wait_for_timeout(450);assert db(a)==[[7]],db(a)
 a.keyboard.press('Control+z');a.wait_for_timeout(450);assert db(a)==[[6]]
 a.keyboard.press('Control+Shift+z');a.wait_for_timeout(450);assert db(a)==[[7]]
 a.fill('#color','#c04036');a.locator('#size').press('ArrowRight')
 line((85,355),(380,355));line((230,255),(230,410))
 line(*[(230+x,355-x*x/115) for x in range(-120,121,10)])
 shot('A');a.click('#add');ready(a);draw(a)
 orig=take('A.fusco');assert [len(p['objects']) for p in orig['b']['pages']]==[10,1]
 objs=orig['b']['pages'][0]['objects'];assert len({o['base'] for o in objs})==2 and len({o['fill'] for o in objs})==2
 print('PASS A undo redo, 2 pages, 10+1 objects',flush=True);home()
 pdfbook('Physics.pdf');a.click('#plus');draw(a);a.click('[data-label="ไฮไลต์"]');line((104,222),(345,222))
 a.wait_for_timeout(450);shot('B');a.locator('aside button').nth(1).click();ready(a);line((15,62),(182,62));a.wait_for_timeout(400)
 bdata=take('B.fusco');assert len(bdata['files'])==1 and [len(p['objects']) for p in bdata['b']['pages']][:2]==[2,1]
 take('B.pdf','#export')
 with fitz.open(ev/'B.pdf') as d:
  assert len(d)==4 and d[0].get_drawings()
  with fitz.open(out/'inputs/Physics.pdf') as original:
   for idx in (0,1):
    assert len(d[idx].get_drawings())>len(original[idx].get_drawings())
    assert d[idx].get_text().strip()==original[idx].get_text().strip()
  d[0].get_pixmap().save(ev/'export.png')
 import base64
 assert base64.b64decode(next(iter(bdata['files'].values())))==(out/'inputs/Physics.pdf').read_bytes()
 home();a.reload();a.get_by_text('Calculus I • อนุพันธ์',exact=True).first.click();ready(a)
 again=take('A-after.fusco');assert orig['b']['pages']==again['b']['pages']
 a.keyboard.press('Control+z');a.wait_for_timeout(450)
 assert take('A-undo.fusco')['b']['pages']==orig['b']['pages']
 print('PASS A-B-A page objects exact; B PDF bytes match',flush=True)
 c.close();c,a=launch()
 for name,expected,key in [('Calculus I',orig,'A1'),('Physics',bdata,'B1'),('Calculus I',orig,'A2')]:
  a.locator('article button').filter(has_text=name).first.click();ready(a)
  actual=take('restart-'+key+'.fusco')['b']
  assert actual['id']==expected['b']['id'] and actual['pages']==expected['b']['pages'],key
  home()
 print('PASS Chromium restart A-B-A identity, page order and all objects',flush=True)
 # Hold a second IndexedDB write transaction until Home has been requested.
 a.get_by_text('Calculus I • อนุพันธ์',exact=True).first.click();ready(a)
 a.evaluate("""async()=>{let d=new Dexie('FuscoPersonal2');await d.open();
 await new Promise(start=>{d.transaction('rw',d.table('books'),async()=>{
 await d.table('books').count();start();await Dexie.waitFor(new Promise(r=>window.releaseSave=r),5000)
 }).then(()=>d.close())})}""")
 line((45,65),(135,78));a.click('#home');a.wait_for_timeout(100)
 assert a.is_visible('#live');a.evaluate("releaseSave()");a.wait_for_selector('#create')
 a.locator('article button').filter(has_text='Physics').first.click();ready(a)
 assert take('B-wait.fusco')['b']['pages']==bdata['b']['pages'];home()
 a.locator('article button').filter(has_text='Calculus').first.click();ready(a)
 assert len(take('A-wait.fusco')['b']['pages'][1]['objects'])==2;home()
 print('PASS switch while write locked',flush=True)
 import time
 session=c.new_cdp_session(a);session.send('Performance.enable')
 def heap():return round(session.send('Runtime.getHeapUsage')['usedSize']/1048576,1)
 initial=heap();t=time.perf_counter()
 pdfbook('Large.pdf');assert a.locator('.pdfSlot').count()==100
 print('100 page ready s',round(time.perf_counter()-t,2),'heap MiB',initial,heap(),flush=True)
 for j in (0,49,99):
  a.locator('aside button').nth(j).click();ready(a);draw(a)
 for _ in range(5):a.mouse.move(700,600);a.mouse.wheel(0,-1650)
 a.wait_for_timeout(1200);ready(a);shot('C')
 large=take('C.fusco');assert all(large['b']['pages'][j]['objects'] for j in (0,49,99))
 print('PASS 100 pages 1/50/100 ink; rapid wheel; preview count',a.locator('.pdfSlot>canvas').count(),flush=True)
 a.set_viewport_size({'width':1024,'height':830})
 for _ in range(9):a.locator('#minus').evaluate('e=>e.click()');a.wait_for_timeout(120)
 a.locator('#plus').evaluate('e=>e.click()');ready(a)
 take('C.pdf','#export')
 with fitz.open(ev/'C.pdf') as result,fitz.open(out/'inputs/Large.pdf') as source:
  assert len(result)==100
  for j in (0,49,99):
   assert len(result[j].get_drawings())>len(source[j].get_drawings())
 print('PASS 100 page export; final JS heap MiB',heap(),flush=True)
 c.close();c=b.new_context();a=start(c);importfile(a,ev/'B.fusco');ready(a)
 assert db(a)==[[2,1,0,0]],db(a)
 print('PASS B restored fresh profile',flush=True);assert not errors,errors
 b.close();srv.shutdown()
