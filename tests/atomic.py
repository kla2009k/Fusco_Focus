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
 import copy,hashlib
 d=json.loads(Path(sys.argv[1] if len(sys.argv)>1 else 'artifacts/evidence/B.fusco').read_text("utf8"))
 f=next(iter(d["files"].values()))
 d["files"]={"one":f,"two":f}
 d["b"]["pages"]=d["b"]["pages"][:2]
 d["b"]["i"]=0
 for page,key in zip(d["b"]["pages"],d["files"]):page["pdf"]=key
 p=start(b.new_context());alerts=[];p.on("dialog",lambda x:(alerts.append(x.message),x.dismiss()))
 new(p);draw(p);p.click("#home");p.wait_for_selector("#create")
 def snap():
  data=p.evaluate("""async()=>{let d=new Dexie('FuscoPersonal2');await d.open();
  let a=await Promise.all(['books','files','versions'].map(k=>d.table(k).toArray()));
  for(let f of a[1])f.data=Array.from(new Uint8Array(f.data));d.close();return a}""")
  return [(len(a),hashlib.sha256(json.dumps(a,sort_keys=True).encode()).hexdigest()) for a in data]
 before=snap();print("baseline",before)
 assert db(p)==[[1]]
 for case in ["missing","bad64","bytes","range","quota","empty","valid"]:
  x=copy.deepcopy(d);q=x["b"]["pages"][1];alerts.clear()
  if case=="missing":del x["files"]["two"]
  if case=="bad64":x["files"]["two"]="!!!"
  if case=="bytes":x["files"]["two"]="YWJj"
  if case=="range":q["n"]=9999
  if case=="empty":q["pdf"]=""
  if case=="quota":p.evaluate("""()=>{window.writes=0;for(let k of ['put','add']){
   let proto=IDBObjectStore.prototype,original=proto[k];proto[k]=function(...args){
   if(this.name==='files'&&++window.writes===2)throw new DOMException('test','QuotaExceededError');
   return original.apply(this,args)}}}""")
  with p.expect_file_chooser() as fc:p.click("#restore")
  fc.value.set_files({"name":"case.fusco","mimeType":"application/json","buffer":json.dumps(x).encode()})
  for _ in range(80):
   p.wait_for_timeout(100)
   if alerts or p.locator("#live").is_visible():break
  p.wait_for_timeout(350);after=snap()
  print(case,[i[0] for i in after],alerts,after==before,flush=True)
  if case=="quota":assert p.evaluate("writes")==2
  if case!="valid":assert alerts and before==after,case
  else:
   assert not alerts and after[0][0]==2 and after[1][0]==2
   p.reload();openbook(p);assert snap()[1]==after[1]
 assert not errors,errors
 b.close();srv.shutdown()
