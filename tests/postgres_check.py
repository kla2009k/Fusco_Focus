"""Use only a fresh, disposable PostgreSQL test DB."""
import os,sys,tempfile
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from app import create_app
from postgres_store import PostgresStore
from migrate_rooms import migrate
from store import Store
import psycopg
dsn=os.environ['FUSCO_TEST_DSN']
pg=PostgresStore(dsn)
with pg.connect() as db:
    assert not db.execute('SELECT count(*) FROM fusco_rooms').fetchone()[0]
with tempfile.TemporaryDirectory() as tmp:
    src=Path(tmp)/'test.db'
    sqlite=Store(src)
    sqlite.create(dict(code='TEST12',counter=0,title='โจทย์ ๑'))
    assert migrate(src,dsn)==1
    with pg.room('TEST12') as row:assert row is None
    assert migrate(src,dsn,True)==1
    sqlite.create(dict(code='AAA111'))
    try:migrate(src,dsn,True)
    except psycopg.errors.UniqueViolation:pass
    else:raise AssertionError('duplicate allowed')
    with pg.room('AAA111') as row:assert row is None
    def increment(_):
        with pg.room('TEST12',True) as row:row['counter']+=1
    with ThreadPoolExecutor(max_workers=4) as pool:list(pool.map(increment,range(12)))
    with pg.room('TEST12') as row:assert row['counter']==12 and row['title']=='โจทย์ ๑'
    config=dict(TESTING=True,FUSCO_DATABASE_URL=dsn)
    teacher=create_app(config).test_client()
    r=teacher.post('/api/rooms',json=dict(teacher='ครู',name='เลข'),headers={'X-Fusco-Focus':'1'})
    assert r.status_code==201
    code=r.json['code']
    assert create_app(config).test_client().get('/api/rooms/'+code).json['name']=='เลข'
    print('PASS PostgreSQL dry run, migration, duplicate rollback, 12 concurrent updates, Flask restart')

