"""Offline, insert-only SQLite -> PostgreSQL. Stop writers first; duplicate codes abort the entire batch."""
import argparse
import json
import os
import sqlite3
from contextlib import closing
from pathlib import Path
from postgres_store import PostgresStore


def migrate(source, dsn, apply=False):
    count = 0
    target = PostgresStore(dsn)
    with closing(sqlite3.connect(Path(source).resolve().as_uri()+'?mode=ro',uri=True)) as old, target.connect() as new:
        for code, data in old.execute('SELECT code,data FROM rooms ORDER BY code'):
            if json.loads(data)['code'] != code:
                raise ValueError('inconsistent source')
            new.execute('INSERT INTO fusco_rooms (code,data) VALUES (%s,%s)',(code,data))
            if new.execute('SELECT data FROM fusco_rooms WHERE code=%s',(code,)).fetchone()[0] != data:
                raise ValueError('round-trip mismatch')
            for assignment in json.loads(data).get('assignments',[]):
                if assignment.get('pdfSize'):
                    pdf=old.execute('SELECT pdf FROM fusco_files WHERE code=? AND aid=?',(code,assignment['id'])).fetchone()
                    if not pdf or len(pdf[0])!=assignment['pdfSize']:
                        raise ValueError('missing worksheet PDF')
                    new.execute('INSERT INTO fusco_files(code,aid,pdf) VALUES (%s,%s,%s)',(code,assignment['id'],pdf[0]))
            for student in json.loads(data).get('students',[]):
                for work in student.get('works',{}).values():
                    for item in [work,*work.get('versions',[])]:
                        if not item.get('pdfKey'):
                            continue
                        key=item['pdfKey']
                        pdf=old.execute('SELECT pdf FROM fusco_files WHERE code=? AND aid=?',(code,key)).fetchone()
                        if not pdf or len(pdf[0])!=item['pdfBytes']:
                            raise ValueError('missing student PDF')
                        new.execute('INSERT INTO fusco_files(code,aid,pdf) VALUES (%s,%s,%s)',(code,key,pdf[0]))
            count += 1
        if not apply:
            new.rollback()
    return count


if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('source',type=Path)
    parser.add_argument('--apply',action='store_true')
    args=parser.parse_args()
    count=migrate(args.source,os.environ['FUSCO_DATABASE_URL'],args.apply)
    print('Inserted' if args.apply else 'Verified, rolled back',count,'rooms')

