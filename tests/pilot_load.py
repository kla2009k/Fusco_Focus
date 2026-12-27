"""Local disposable Flask + SQLite exercise; no requests to live systems."""
import io, sys, sqlite3, time, tempfile, hashlib, math, json, threading, tracemalloc
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from contextlib import closing
import fitz
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from app import create_app

H={'X-Fusco-Focus':'1'}

def pdf(label):
    with fitz.open() as document:
        document.new_page().insert_text((64,64),label)
        return document.tobytes()

def run(n,root):
    source=root/'source.db'
    app=create_app({'TESTING':True,'DATABASE':str(source)})
    teacher=app.test_client()
    code=teacher.post('/api/rooms',json={'teacher':'Demo','name':'Pilot'},headers=H).json['code']
    task=teacher.post('/api/teacher/'+code+'/assignments',headers=H,data={
        'title':'Physics','instructions':'Show work','pdf':(io.BytesIO(pdf('Question')),'q.pdf')})
    assert task.status_code==201
    aid=task.json['id']
    url=f'/api/student/{code}/work/{aid}/pdf'
    clients=[app.test_client() for _ in range(n)]
    answers=[pdf(f'Answer {i}') for i in range(n)]
    for i,c in enumerate(clients):
        assert c.post(f'/api/rooms/{code}/join',json={'name':f'Test{i}','consent':True},headers=H).status_code==201
    roster=teacher.get('/api/teacher/'+code).json['students']
    ids={row['name']:row['id'] for row in roster}
    def send(i,raw):
        return clients[i].post(url,headers=H,data={'requestId':f'local-test-{i:08d}','revision':'0','pdf':(io.BytesIO(raw),'a.pdf')})
    barrier=threading.Barrier(n,timeout=30)
    def submit(i):
        barrier.wait()
        t=time.perf_counter()
        response=send(i,answers[i])
        duration=(time.perf_counter()-t)*1000
        assert response.status_code==200,response.status_code
        receipt=response.json['receipt']
        assert receipt['sha256']==hashlib.sha256(answers[i]).hexdigest()
        return duration,receipt
    tracemalloc.start()
    with ThreadPoolExecutor(n) as pool:
        results=list(pool.map(submit,range(n)))
    peak=tracemalloc.get_traced_memory()[1];tracemalloc.stop()
    assert len({r['id'] for _,r in results})==n
    retry=send(0,answers[0]).json
    assert retry['replayed'] and retry['receipt']==results[0][1]
    assert send(0,answers[1]).status_code==409
    assert app.test_client().get(url).status_code==401
    for i,c in enumerate(clients):
        link=f"/api/teacher/{code}/work/{ids[f'Test{i}']}/{aid}/pdf"
        assert c.get(link).status_code==401
        assert teacher.get(link).data==c.get(url).data==answers[i]
    target=root/'restore.db'
    t=time.perf_counter()
    with closing(sqlite3.connect(source)) as db, closing(sqlite3.connect(target)) as restored:
        db.backup(restored)
        assert restored.execute('pragma integrity_check').fetchone()==('ok',)
        def snapshot(conn):
            return (conn.execute('select * from rooms order by code').fetchall(),
              {key:hashlib.sha256(raw).hexdigest() for key,raw in conn.execute('select aid,pdf from fusco_files')})
        assert snapshot(db)==snapshot(restored)
        assert len(snapshot(restored)[1])==n+1
        students=json.loads(snapshot(restored)[0][0][1])['students']
        for person in students:
            w=person['works'][aid]
            assert snapshot(restored)[1][w['pdfKey']]==w['receipt']['sha256']
    durations=sorted(d for d,_ in results)
    print(f'PASS n={n} pdf={len(answers[0])}B p50={durations[math.ceil(n*.5)-1]:.1f}ms p95={durations[math.ceil(n*.95)-1]:.1f}ms PythonPeak={peak/1048576:.2f}MiB backup+verify={(time.perf_counter()-t)*1000:.1f}ms files={n+1}',flush=True)

if __name__=='__main__':
    for n in (5,15,30,40):
        with tempfile.TemporaryDirectory() as tmp:
            run(n,Path(tmp))
