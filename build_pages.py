"""Create a clean Cloudflare Pages artifact, independent of Python backend packages."""
from pathlib import Path
from shutil import copytree,copyfile
from web12 import SITE,ROOT,worker
import json
out=ROOT/'dist'
if out.exists():
    raise SystemExit('Use a clean checkout or move the old dist folder first.')
copytree(SITE,out)
copytree(ROOT/'static',out/'static')
(out/'sw.js').write_bytes(worker().encode('utf8'))
copyfile(ROOT/'pages.mjs',out/'_worker.js')
routes=['/api/*','/classroom','/join/*','/student/*','/teacher/*']
(out/'_routes.json').write_text(json.dumps(dict(version=1,include=routes,exclude=[])))
for f in out.rglob('*'):
    if f.is_file() and (f.name.startswith('.') or f.suffix in ('.db','.py','.sqlite','.env','.log')):
        raise SystemExit('Unexpected artifact: '+f.name)
print('Pages ready:',sum(f.is_file() for f in out.rglob('*')),'files')

