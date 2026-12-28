import tempfile,threading,logging
from app import create_app
from werkzeug.serving import make_server
from playwright.sync_api import sync_playwright
logging.getLogger('werkzeug').setLevel(logging.ERROR)
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as d,sync_playwright() as pw:
 server=make_server('127.0.0.1',0,create_app(dict(DATABASE=d+'/test.db',TESTING=True)))
 threading.Thread(target=server.serve_forever,daemon=True).start()
 b=pw.chromium.launch()
 for w in (320,390,820,1366):
  p=b.new_page(viewport={'width':w,'height':850});p.set_default_timeout(3000)
  p.goto('http://127.0.0.1:'+str(server.server_port));p.locator('a[href="/notes/pilot.html"]').click()
  p.locator('nav button').nth(1).click();p.reload();assert p.locator('#start').get_attribute('href')=='/classroom'
  p.select_option('#rate','149');assert '298' in p.inner_text('output') and '7.20' in p.inner_text('output')
  p.fill('#students','0');assert '1–' in p.inner_text('output')
  p.click('#forget');assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  print(w,'PASS')
 b.close();server.shutdown()
