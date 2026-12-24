"""Small single-instance SQLite store; each room mutation is transactional."""
import json
import sqlite3
from contextlib import closing, contextmanager
from pathlib import Path


class Store:
    def __init__(self, path):
        self.path = path
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        with closing(self.connect()) as db:
            db.execute('PRAGMA journal_mode=WAL')
            db.execute('CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY, data TEXT NOT NULL)')
            db.execute('CREATE TABLE IF NOT EXISTS fusco_files (code TEXT, aid TEXT, pdf BLOB NOT NULL, PRIMARY KEY(code,aid))')
            db.commit()

    def connect(self):
        return sqlite3.connect(self.path, timeout=15)

    def create(self, room):
        db = self.connect()
        try:
            with db:
                db.execute('INSERT INTO rooms VALUES (?, ?)', (room['code'], json.dumps(room, ensure_ascii=False)))
        finally:
            db.close()

    @contextmanager
    def room(self, code, write=False):
        db = self.connect()
        try:
            if write:
                db.execute('BEGIN IMMEDIATE')
            row = db.execute('SELECT data FROM rooms WHERE code = ?', (code,)).fetchone()
            room = json.loads(row[0]) if row else None
            yield room
            if write and room is not None:
                upload = room.pop('_upload', None)
                if upload:
                    db.execute('INSERT INTO fusco_files(code,aid,pdf) VALUES (?,?,?)', (code,*upload))
                db.execute('UPDATE rooms SET data = ? WHERE code = ?', (json.dumps(room, ensure_ascii=False), code))
                db.commit()
        except Exception:
            db.rollback()
            raise
        finally:
            db.close()

    def attachment(self, code, aid):
        with closing(self.connect()) as db:
            row = db.execute('SELECT pdf FROM fusco_files WHERE code=? AND aid=?',(code,aid)).fetchone()
            return bytes(row[0]) if row else None
