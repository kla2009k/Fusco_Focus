"""Local-only launcher: bind before opening the browser; never connect to production."""
import os
import webbrowser
from waitress import create_server
from app import create_app

if __name__ == '__main__':
    for key in ('FUSCO_DATABASE_URL','FUSCO_REQUIRE_POSTGRES','PUBLIC_URL','RENDER_EXTERNAL_URL',
                'DATABASE_PATH','EPHEMERAL_DEMO'):
        os.environ.pop(key, None)
    server = create_server(create_app(), host='127.0.0.1', port=8112, threads=8,
                           max_request_body_size=22_000_000)
    print('Fusco 12 | http://127.0.0.1:8112/ | Ctrl+C to stop', flush=True)
    webbrowser.open('http://127.0.0.1:8112/')
    server.run()
