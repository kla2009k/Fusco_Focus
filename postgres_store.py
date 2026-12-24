"""Optional durable single-room transactions. Never fall back silently to a local DB."""
import json
from contextlib import contextmanager
import psycopg


class PostgresStore:
    def __init__(self, dsn):
        self.dsn = dsn
        with self.connect() as db:
            db.execute('CREATE TABLE IF NOT EXISTS fusco_rooms (code TEXT PRIMARY KEY, data TEXT NOT NULL)')

    def connect(self):
        return psycopg.connect(self.dsn, connect_timeout=8)

    def create(self, room):
        with self.connect() as db:
            db.execute('INSERT INTO fusco_rooms (code,data) VALUES (%s,%s)',
                       (room['code'], json.dumps(room,ensure_ascii=False)))

    @contextmanager
    def room(self, code, write=False):
        with self.connect() as db:
            query = 'SELECT data FROM fusco_rooms WHERE code=%s'
            row = db.execute(query + (' FOR UPDATE' if write else ''), (code,)).fetchone()
            room = json.loads(row[0]) if row else None
            yield room
            if write and room is not None:
                db.execute('UPDATE fusco_rooms SET data=%s WHERE code=%s',
                           (json.dumps(room,ensure_ascii=False),code))

