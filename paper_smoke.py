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
  p.fill('#title',title);p.fill('#cover',['#185598','#177367','#663980','#a34535'][i])
  p.click('#newbook .primary');p.wait_for_selector('main');p.click('#home');p.wait_for_selector('#title')
 p.locator('.pin').first.click()
 p.reload();p.click('#starBooks');assert p.locator('article:visible').count()==1
 p.click('#allBooks');p.fill('#query','Calculus');assert p.locator('article:visible').count()==1
 p.fill('#query','');p.click('#layout');p.click('#layout')
 for w in [1366,820,390,320]:
  p.set_viewport_size({'width':w,'height':900});p.screenshot(path='artifacts/paper-'+str(w)+'.png',full_page=True)
  print(w,p.evaluate('document.documentElement.scrollWidth'))
 p.click('#resume button');p.wait_for_selector('main');srv.shutdown()
