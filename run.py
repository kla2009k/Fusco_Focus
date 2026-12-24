"""Cross-platform server for local previews and a single Render instance."""
import os

from waitress import serve

from app import create_app

if __name__ == '__main__':
    host = os.environ.get('HOST', '0.0.0.0' if os.environ.get('RENDER') else '127.0.0.1')
    port = int(os.environ.get('PORT', '8091'))
    print(f'Fusco Focus is listening at http://{host}:{port}', flush=True)
    serve(create_app(), host=host, port=port, threads=8, max_request_body_size=22_000_000)
