from pathlib import Path
from threading import Thread
from tempfile import TemporaryDirectory
from werkzeug.serving import make_server
from playwright.sync_api import sync_playwright
import logging
from app import create_app
logging.getLogger("werkzeug").setLevel(logging.ERROR)
with TemporaryDirectory(ignore_cleanup_errors=True) as tmp,sync_playwright() as pw:
 srv=make_server('127.0.0.1',0,create_app({'DATABASE':tmp+'/test.db','TESTING':True}),threaded=True)
 Thread(target=srv.serve_forever,daemon=True).start()
 p=pw.chromium.launch().new_page()
 p.set_default_timeout(3500)
 p.on('pageerror',lambda e:print(e))
 p.goto('http://127.0.0.1:'+str(srv.server_port)+'/notes/')
 for i,title in enumerate(['General Physics','Calculus I','Programming','English for Communication']):
  p.click('#create');p.fill('#title',title);p.fill('#cover',['#185598','#177367','#663980','#a34535'][i])
  p.click('#newbook .primary');p.wait_for_selector('main');p.click('#home');p.wait_for_selector('#create')
 p.locator('.pin').first.click()
 p.reload();p.click('#starBooks');assert p.locator('article:visible').count()==1
 p.click('#allBooks');p.fill('#query','Calculus');assert p.locator('article:visible').count()==1
 p.fill('#query','');p.click('#settingsOpen');p.click('#layout');p.click('#layout');p.keyboard.press('Escape')
 for w in [1366,820,390,320]:
  p.set_viewport_size({'width':w,'height':900});p.screenshot(path='artifacts/paper-'+str(w)+'.png',full_page=True)
  print(w,p.evaluate('document.documentElement.scrollWidth'))
 for w in [1366,390]:
  p.set_viewport_size({'width':w,'height':850})
  p.click('#create');p.fill('#title','Logo '+str(w));p.click('#newbook .primary')
  p.wait_for_selector('#live');p.wait_for_selector('#share:enabled',state='attached')
  p.wait_for_timeout(320)
  r=p.locator('#live').bounding_box()
  p.mouse.move(r['x']+35,r['y']+105);p.mouse.down()
  p.mouse.move(r['x']+155,r['y']+125,steps=10);p.mouse.up()
  p.click('#noteBrand');p.wait_for_selector('#create')
  assert p.url.endswith('/notes/')
  p.click('#back5' if w>740 else '#allBooks');p.reload();p.click('#resume button');p.wait_for_selector('#live')
  assert p.evaluate("""async name=>{const d=new Dexie('FuscoPersonal2');await d.open();const b=(await d.table('books').toArray()).find(b=>b.name===name);d.close();return b.pages[0].objects.length}""",'Logo '+str(w))==1
  p.click('#home');p.wait_for_selector('#create')
  print('PASS logo and persisted ink',w)
 srv.shutdown()
