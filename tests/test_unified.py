import os, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
from app import create_app
from web12 import worker
import json


class Unified(unittest.TestCase):
    def test_assets_and_classroom_separation(self):
        with tempfile.TemporaryDirectory() as tmp:
            client=create_app(dict(TESTING=True,DATABASE=str(Path(tmp)/'one.db'))).test_client()
            paths=json.loads(worker().split('FILES=')[1].split(';')[0])
            self.assertIn('/notes/',paths)
            for path in paths:
                self.assertFalse(path.startswith(('/student','/teacher','/classroom','/api','/join')))
                with client.get(path) as r:
                    self.assertEqual(r.status_code,200,path)
                    if path.endswith('.mjs'):
                        self.assertEqual(r.mimetype,'text/javascript')
            for path in ['/classroom','/teacher/ABC234','/student/ABC234','/join/ABC234']:
                with client.get(path) as r:
                    self.assertIn(b'/static/main.js',r.data)
            self.assertEqual(client.get('/api/health').headers['Cache-Control'],'no-store')

    def test_persistent_mode_requires_dsn(self):
        with patch.dict(os.environ,{'FUSCO_REQUIRE_POSTGRES':'1','FUSCO_DATABASE_URL':''}):
            with self.assertRaisesRegex(RuntimeError,'FUSCO_DATABASE_URL'):
                create_app()

