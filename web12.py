"""Serve the installable personal shell alongside, never over, classroom routes."""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SITE = ROOT / 'public'


def worker():
    paths = []
    template = (ROOT / 'worker.js').read_bytes()
    digest = hashlib.sha256(template)
    for f in sorted(SITE.rglob('*')):
        if not f.is_file() or 'LICENSE' in f.name or f.name in ('OFL.txt', '_headers', '404.html'):
            continue
        path = '/' + f.relative_to(SITE).as_posix().removesuffix('index.html')
        paths.append(path)
        digest.update(path.encode())
        digest.update(f.read_bytes())
    name = 'fusco-unified-' + digest.hexdigest()[:20]
    return f'const CACHE={json.dumps(name)}, FILES={json.dumps(paths)};\n' + template.decode()


def mount(app):
    from flask import request, Response, send_from_directory
    script = worker()
    policy = next(row.split(': ',1)[1] for row in (SITE / '_headers').read_text().splitlines()
                  if 'Content-Security-Policy:' in row)

    @app.get('/sw.js')
    def service_worker():
        return Response(script, mimetype='text/javascript', headers={'Cache-Control':'no-cache'})

    @app.get('/', defaults={'asset':'index.html'})
    @app.get('/notes/', defaults={'asset':'notes/index.html'})
    @app.get('/notes/<path:name>')
    def personal(asset=None, name=None):
        return resource(asset or 'notes/' + name)

    def resource(asset):
        mime = {'.mjs':'text/javascript', '.webmanifest':'application/manifest+json'}.get(Path(asset).suffix)
        return send_from_directory(SITE, asset, mimetype=mime)

    for f in SITE.iterdir():
        if f.name in ('manifest.webmanifest', 'app.css', 'install.js'):
            app.add_url_rule('/'+f.name, 'shell_'+f.name, resource, defaults={'asset':f.name})

    @app.after_request
    def notebook_headers(response):
        if response.mimetype == 'text/html' and response.status_code == 200 and request.endpoint == 'personal':
            response.headers['Content-Security-Policy'] = policy
        response.headers['Permissions-Policy'] = 'camera=(), microphone=(), geolocation=()'
        return response

