import base64
import csv
import hashlib
import io
import math
import os
import re
import secrets
import threading
import time
from collections import defaultdict, deque
from functools import wraps
from pathlib import Path
from urllib.parse import urlsplit

import qrcode
import qrcode.image.svg
from flask import Flask, abort, jsonify, request, send_from_directory
from PIL import Image
from werkzeug.exceptions import HTTPException

from presence import close_event, event_view, student_view, update_presence
from store import Store
from web12 import mount

ROOT = Path(__file__).parent


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def string(data, key, limit, required=True):
    value = data.get(key, '')
    if not isinstance(value, str) or len(value) > limit or (required and not value.strip()):
        abort(400, f'กรุณาตรวจสอบข้อมูล {key}')
    return value.strip()


def image_data(value):
    if not value:
        return ''
    if not isinstance(value, str) or len(value) > 1_500_000 or not re.match(r'^data:image/(png|jpeg|webp);base64,', value):
        abort(400, 'รองรับรูป PNG, JPEG หรือ WebP ขนาดไม่เกิน 1 MB')
    try:
        raw = base64.b64decode(value.split(',', 1)[1], validate=True)
        with Image.open(io.BytesIO(raw)) as img:
            if img.width * img.height > 16_000_000 or img.format not in ('PNG', 'JPEG', 'WEBP'):
                raise ValueError('invalid image')
            img.verify()
    except Exception:
        abort(400, 'ไฟล์รูปภาพไม่ถูกต้อง')
    return value


def valid_strokes(strokes):
    if not isinstance(strokes, list) or len(strokes) > 1200:
        abort(400, 'จำนวนเส้นมากเกินไป')
    count = 0
    for stroke in strokes:
        if not isinstance(stroke, dict) or not re.fullmatch(r'#[0-9a-fA-F]{6}', str(stroke.get('color', ''))):
            abort(400, 'ข้อมูลปากกาไม่ถูกต้อง')
        width = stroke.get('width')
        points = stroke.get('points')
        if stroke.get('tool', 'pen') not in ('pen', 'highlight', 'line'):
            abort(400, 'ชนิดปากกาไม่ถูกต้อง')
        if type(width) not in (int, float) or not 1 <= width <= 40 or not isinstance(points, list) or not points:
            abort(400, 'ข้อมูลเส้นไม่ถูกต้อง')
        count += len(points)
        if count > 35000:
            abort(400, 'พื้นที่เขียนเต็ม กรุณาลบบางส่วนก่อนบันทึก')
        for point in points:
            if not isinstance(point, list) or len(point) != 2 or any(type(v) not in (int, float) or not math.isfinite(v) or not 0 <= v <= 1600 for v in point):
                abort(400, 'ตำแหน่งปากกาไม่ถูกต้อง')
    return strokes


def valid_pages(data):
    pages = data.get('pages', [{'paper': 'grid', 'strokes': data.get('strokes', [])}])
    if not isinstance(pages, list) or not 1 <= len(pages) <= 20:
        abort(400, 'รองรับสมุด 1 ถึง 20 หน้า')
    result, count = [], 0
    for page in pages:
        if not isinstance(page, dict) or page.get('paper') not in ('blank', 'lined', 'grid', 'dots', 'worksheet'):
            abort(400, 'รูปแบบกระดาษไม่ถูกต้อง')
        strokes = valid_strokes(page.get('strokes', []))
        count += sum(len(s['points']) for s in strokes)
        if count > 35000:
            abort(400, 'สมุดเต็ม กรุณาลบบางเส้นก่อนบันทึก')
        result.append({'paper': page['paper'], 'strokes': strokes})
    return result


def create_app(config=None):
    app = Flask(__name__, static_folder='static')
    app.config.update(DATABASE=os.environ.get('DATABASE_PATH', str(ROOT / 'data' / 'fusco.db')),
                      EPHEMERAL_DEMO=os.environ.get('EPHEMERAL_DEMO') == '1',
                      MAX_CONTENT_LENGTH=2_000_000, CLOCK=time.time,
                      PUBLIC_URL=(os.environ.get('PUBLIC_URL') or os.environ.get('RENDER_EXTERNAL_URL', '')).rstrip('/'))
    app.config.update(config or {})
    dsn = app.config.get('FUSCO_DATABASE_URL') if app.testing else os.environ.get('FUSCO_DATABASE_URL')
    if dsn:
        from postgres_store import PostgresStore
        store = PostgresStore(dsn)
        app.config['EPHEMERAL_DEMO'] = False
    elif not app.testing and os.getenv('FUSCO_REQUIRE_POSTGRES') == '1':
        raise RuntimeError('Missing FUSCO_DATABASE_URL')
    else:
        store = Store(app.config['DATABASE'])
    attempts = defaultdict(deque)
    rate_lock = threading.Lock()

    def now():
        return app.config['CLOCK']()

    @app.before_request
    def protect_mutations():
        if request.method != 'POST':
            return
        if request.endpoint in ('assignment','submit_pdf') and request.mimetype == 'multipart/form-data':
            request.max_content_length = 22_000_000
        origin = request.headers.get('Origin')
        allowed = urlsplit(app.config['PUBLIC_URL']).netloc or request.host
        if origin and urlsplit(origin).netloc != allowed:
            abort(403, 'ไม่อนุญาตคำขอจากเว็บไซต์อื่น')
        if not origin and request.headers.get('X-Fusco-Focus') != '1':
            abort(403, 'คำขอไม่ถูกต้อง กรุณาโหลดหน้าใหม่')
        if request.path.startswith('/api/rooms'):
            with rate_lock:
                stamp = time.monotonic()
                # Bound memory and permit a full class sharing one school IP.
                for key in list(attempts):
                    if not attempts[key] or stamp - attempts[key][-1] > 60:
                        del attempts[key]
                key = (request.remote_addr, 'create' if request.path == '/api/rooms' else 'join')
                queue = attempts[key]
                while queue and stamp - queue[0] > 60:
                    queue.popleft()
                if len(queue) >= (10 if key[1] == 'create' else 180):
                    abort(429, 'ส่งคำขอบ่อยเกินไป กรุณารอสักครู่')
                queue.append(stamp)

    mount(app)

    @app.after_request
    def headers(response):
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['X-Frame-Options'] = 'SAMEORIGIN' if request.path=='/notes/' else 'DENY'
        response.headers['Referrer-Policy'] = 'same-origin'
        response.headers['Content-Security-Policy'] = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
        if request.path.startswith('/api/'):
            response.headers['Cache-Control'] = 'no-store'
        if app.config['PUBLIC_URL'].startswith('https:'):
            response.headers['Strict-Transport-Security'] = 'max-age=31536000'
        return response

    @app.errorhandler(HTTPException)
    def http_error(error):
        return jsonify(error=error.description), error.code

    def body():
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            abort(400, 'ข้อมูลที่ส่งมาไม่ถูกต้อง')
        return data

    def require_room(room):
        if room is None:
            abort(404, 'ไม่พบห้องเรียน ตรวจสอบรหัสห้องอีกครั้ง')

    def authorize(room, role, code):
        token = request.cookies.get(f'ff_{role}_{code}', '')
        hashed = digest(token)
        if role == 'teacher' and secrets.compare_digest(hashed, room['teacherHash']):
            return None
        if role == 'student':
            student = next((s for s in room['students'] if secrets.compare_digest(s['hash'], hashed)), None)
            if student:
                return student
        abort(401, 'กรุณาเข้าห้องเรียนอีกครั้ง')

    def session_response(data, role, code, token, status=200):
        response = jsonify(data)
        response.status_code = status
        response.set_cookie(f'ff_{role}_{code}', token, httponly=True, secure=app.config['PUBLIC_URL'].startswith('https:') or request.is_secure,
                            samesite='Strict', max_age=7 * 86400, path=f'/api/{role}/{code}')
        return response

    def protected(role, write=False):
        def decorator(fn):
            @wraps(fn)
            def wrapped(code, **kwargs):
                with store.room(code, write) as room:
                    require_room(room)
                    student = authorize(room, role, code)
                    return fn(room, student, **kwargs)
            return wrapped
        return decorator

    def public_room(room):
        return {k: room[k] for k in ('code', 'name', 'teacher', 'active', 'createdAt', 'endedAt')}

    @app.get('/api/health')
    def health():
        return jsonify(status='ok', app='Fusco Focus', release='14.0-demo', storage='postgres' if dsn else 'sqlite', ephemeralDemo=app.config['EPHEMERAL_DEMO'])

    @app.post('/api/rooms')
    def create_room():
        data = body()
        name, teacher = string(data, 'name', 100), string(data, 'teacher', 60)
        code = ''.join(secrets.choice('ABCDEFGHJKLMNPQRSTUVWXYZ23456789') for _ in range(6))
        token = secrets.token_urlsafe(32)
        room = {'code': code, 'name': name, 'teacher': teacher, 'teacherHash': digest(token), 'active': True,
                'createdAt': now(), 'endedAt': None, 'students': [], 'assignments': [], 'events': []}
        store.create(room)
        return session_response({'code': code, 'key': token}, 'teacher', code, token, 201)

    @app.get('/api/rooms/<code>')
    def room_info(code):
        with store.room(code) as room:
            require_room(room)
            return jsonify(public_room(room))

    @app.post('/api/rooms/<code>/recover')
    def recover(code):
        token = string(body(), 'key', 100)
        with store.room(code) as room:
            require_room(room)
            if not secrets.compare_digest(digest(token), room['teacherHash']):
                abort(401, 'กุญแจครูไม่ถูกต้อง')
            return session_response({'code': code}, 'teacher', code, token)

    @app.post('/api/rooms/<code>/join')
    def join(code):
        data = body()
        name = string(data, 'name', 60)
        if data.get('consent') is not True:
            abort(400, 'กรุณารับทราบการแสดงสถานะก่อนเข้าห้อง')
        with store.room(code, True) as room:
            require_room(room)
            if not room['active']:
                abort(409, 'คาบเรียนนี้จบแล้ว')
            if len(room['students']) >= 80:
                abort(409, 'ห้องเรียนเต็มแล้ว (80 คน)')
            if any(s['name'].casefold() == name.casefold() for s in room['students']):
                abort(409, 'ชื่อนี้อยู่ในห้องแล้ว ใช้ชื่อพร้อมเลขที่เพื่อแยกกัน หรือกลับเข้าจากอุปกรณ์เดิม')
            token = secrets.token_urlsafe(32)
            student = {'id': secrets.token_hex(8), 'name': name, 'hash': digest(token), 'visible': True,
                       'lastSeen': now(), 'seq': 0, 'page': 'หน้าห้องเรียน', 'help': False, 'works': {}}
            room['students'].append(student)
            return session_response({'code': code}, 'student', code, token, 201)

    @app.get('/api/teacher/<code>')
    @protected('teacher')
    def teacher_state(room, _):
        students = {s['id']: s for s in room['students']}
        tasks=[]
        for a in room['assignments']:
            works=[s['works'].get(a['id'],{}) for s in students.values()]
            tasks.append({k:v for k,v in a.items() if k!='image'} | {
                'hasImage':bool(a['image']), 'submittedCount':sum(bool(w.get('submittedAt')) for w in works),
                'returnedCount':sum(bool(w.get('returnedAt')) for w in works)})
        return jsonify(room=public_room(room), assignments=tasks,
                       students=[student_view(room, s, now()) for s in room['students']],
                       events=[event_view(e, students[e['studentId']], now()) for e in room['events']], serverTime=now())

    @app.get('/api/student/<code>')
    @protected('student')
    def student_state(room, student):
        light = request.args.get('light') == '1'
        assignments = [{k: v for k, v in a.items() if k != 'image'} | {'hasImage': bool(a['image'])} for a in room['assignments']] if light else room['assignments']
        works = {aid: {k: v for k, v in w.items() if k not in ('text', 'strokes', 'pages','versions')} for aid, w in student['works'].items()} if light else student['works']
        return jsonify(room=public_room(room), me=student_view(room, student, now()),
                       assignments=assignments, works=works,
                       events=[event_view(e, student, now()) for e in room['events'] if e['studentId'] == student['id']], serverTime=now())

    @app.get('/api/student/<code>/session')
    def student_session(code):
        with store.room(code) as room:
            token = request.cookies.get(f'ff_student_{code}', '')
            authenticated = bool(room and any(secrets.compare_digest(s['hash'], digest(token)) for s in room['students']))
            return jsonify(authenticated=authenticated)

    @app.get('/api/student/<code>/assignment/<aid>')
    @protected('student')
    def student_assignment(room, student, aid):
        assignment = next((a for a in room['assignments'] if a['id'] == aid), None)
        if not assignment:
            abort(404, 'ไม่พบใบงาน')
        return jsonify(assignment=assignment, work=student['works'].get(aid))

    @app.get('/api/student/<code>/assignment/<aid>/pdf')
    @protected('student')
    def worksheet_pdf(room, student, aid):
        if not any(a['id']==aid and a.get('pdfSize') for a in room['assignments']):
            abort(404)
        data=store.attachment(room['code'],aid)
        if not data:
            abort(404)
        return app.response_class(data,mimetype='application/pdf',
            headers={'Content-Disposition':'attachment; filename="worksheet.pdf"'})

    @app.post('/api/student/<code>/presence')
    @protected('student', True)
    def presence(room, student):
        data = body()
        if type(data.get('visible')) is not bool or type(data.get('seq')) is not int or not 0 <= data['seq'] < 2**53:
            abort(400, 'ข้อมูลสถานะไม่ถูกต้อง')
        page = string(data, 'page', 120)
        update_presence(room, student, data['visible'], data['seq'], page, now())
        return jsonify(ok=True, active=room['active'])

    @app.post('/api/student/<code>/help')
    @protected('student', True)
    def help_request(room, student):
        if not room['active']:
            abort(409, 'คาบเรียนจบแล้ว')
        value = body().get('help')
        if type(value) is not bool:
            abort(400, 'ข้อมูลไม่ถูกต้อง')
        student['help'] = value
        return jsonify(ok=True)

    @app.post('/api/student/<code>/reason/<event_id>')
    @protected('student', True)
    def reason(room, student, event_id):
        event = next((e for e in room['events'] if e['id'] == event_id and e['studentId'] == student['id']), None)
        if not event:
            abort(404)
        event['reason'] = string(body(), 'reason', 300)
        return jsonify(ok=True)

    @app.post('/api/teacher/<code>/assignments')
    @protected('teacher', True)
    def assignment(room, _):
        if not room['active']:
            abort(409, 'คาบเรียนจบแล้ว')
        if len(room['assignments']) >= 20:
            abort(409, 'รองรับใบงานสูงสุด 20 ใบต่อคาบ')
        upload = None
        if request.mimetype == 'multipart/form-data':
            data = request.form
            file = request.files.get('pdf')
            upload = file.read(20_000_001) if file else b''
            if len(upload)>20_000_000 or not upload.startswith(b'%PDF-') or b'%%EOF' not in upload[-4096:]:
                abort(400, 'กรุณาเลือก PDF ที่สมบูรณ์ ขนาดไม่เกิน 20 MB')
        else:
            data = body()
        assignment = {'id': secrets.token_hex(8), 'title': string(data, 'title', 100),
                      'instructions': string(data, 'instructions', 5000), 'image': image_data(data.get('image', '')), 'createdAt': now()}
        try:
            maximum=int(str(data.get('maxPoints',10)))
            due=int(str(data.get('dueAt') or 0))
        except ValueError:
            abort(400,'ตรวจคะแนนและกำหนดส่ง')
        if not 1<=maximum<=1000 or not 0<=due<=4102444800:
            abort(400,'คะแนนต้องอยู่ระหว่าง 1 ถึง 1000 และกำหนดส่งไม่เกินปี 2100')
        assignment.update(topic=string(data,'topic',80,False),maxPoints=maximum,dueAt=due or None)
        if upload:
            assignment['pdfSize'] = len(upload)
            room['_upload'] = (assignment['id'], upload)
        room['assignments'].append(assignment)
        return jsonify(assignment), 201

    @app.post('/api/student/<code>/work/<aid>')
    @protected('student', True)
    def save_work(room, student, aid):
        assignment=next((a for a in room['assignments'] if a['id']==aid),None)
        if not assignment:
            abort(404, 'ไม่พบใบงาน')
        data = body()
        if type(data.get('submit', False)) is not bool:
            abort(400, 'ข้อมูลการส่งงานไม่ถูกต้อง')
        previous = student['works'].get(aid, {})
        if not room['active'] and not assignment.get('dueAt') and not previous.get('returnedAt'):
            abort(409, 'คาบเรียนจบแล้ว ไม่สามารถแก้ไขงานได้')
        if data.get('submit') and assignment.get('pdfSize'):
            abort(409,'ส่งงานแก้ไขจากปุ่มส่ง PDF ในสมุด')
        if previous.get('submittedAt'):
            abort(409, 'ส่งงานแล้ว ไม่สามารถแก้ไขได้')
        pages = valid_pages(data)
        student['works'][aid] = {'text': string(data, 'text', 15000, False), 'strokes': pages[0]['strokes'], 'pages': pages,
                                 'updatedAt': now(), 'submittedAt': now() if data.get('submit') else None,
                                 'feedback': previous.get('feedback',''), 'score': None}
        work=student['works'][aid]
        for key in ('returnedAt','pdfKey','pdfBytes','versions','revision','reviewedAt','receipt'):
            if key in previous:
                work[key]=previous[key]
        if data.get('submit'):
            work['returnedAt']=None
            work['reviewedAt']=None
            work['feedback']=''
            work['revision']=work.get('revision',0)+1
            work['late']=bool(assignment.get('dueAt') and now()>=assignment['dueAt'])
        return jsonify(ok=True,work=work)

    @app.post('/api/student/<code>/work/<aid>/pdf')
    @protected('student',True)
    def submit_pdf(room,student,aid):
        task=next((a for a in room['assignments'] if a['id']==aid and a.get('pdfSize')),None)
        if not task:
            abort(404)
        work=student['works'].get(aid,{})
        file=request.files.get('pdf')
        raw=file.read(20_000_001) if file else b''
        if len(raw)>20_000_000 or not raw.startswith(b'%PDF-') or b'%%EOF' not in raw[-4096:]:
            abort(400,'PDF ไม่ถูกต้องหรือเกิน 20 MB')
        request_id=request.form.get('requestId','')
        if request_id and not re.fullmatch(r'[a-zA-Z0-9_-]{16,80}',request_id):
            abort(400,'รหัสการส่งไม่ถูกต้อง')
        checksum=hashlib.sha256(raw).hexdigest()
        previous=work.get('receipt') or {}
        if request_id and previous.get('id')==request_id:
            if previous['sha256']!=checksum or str(previous['revision']-1)!=request.form.get('revision'):
                abort(409,'ไฟล์หรือรุ่นไม่ตรงกับใบรับเดิม')
            if not work.get('submittedAt'):
                abort(409,'ครูส่งคืนแล้ว กรุณาเปิดงานล่าสุด')
            return jsonify(ok=True,revision=previous['revision'],receipt=previous,replayed=True)
        if work.get('submittedAt') or (not room['active'] and not task.get('dueAt') and not work.get('returnedAt')):
            abort(409,'ส่งแล้วหรือปิดรับงาน')
        if request.form.get('revision')!=str(work.get('revision',0)):
            abort(409,'มีการส่งงานจากอีกหน้าต่าง กรุณาเปิดใหม่')
        key='submission-'+secrets.token_hex(16)
        room['_upload']=(key,raw)
        rev=work.get('revision',0)+1
        history=work.get('versions',[])
        if work.get('pdfKey'):
            history.append({k:work.get(k) for k in ('pdfKey','revision','feedback','returnedAt','pdfBytes','receipt')})
        work.update(pdfKey=key,pdfBytes=len(raw),revision=rev,versions=history,
                    text=work.get('text',''),pages=work.get('pages',[]),strokes=work.get('strokes',[]),
                    updatedAt=now(),submittedAt=now(),score=None,feedback='',
                    late=bool(task.get('dueAt') and now()>=task['dueAt']))
        work['returnedAt']=None
        work['reviewedAt']=None
        student['works'][aid]=work
        receipt=dict(id=request_id or secrets.token_hex(16),revision=rev,
                     receivedAt=work['submittedAt'],sha256=checksum,size=len(raw))
        work['receipt']=receipt
        return jsonify(ok=True,revision=rev,receipt=receipt,replayed=False)

    @app.get('/api/student/<code>/work/<aid>/pdf')
    @protected('student')
    def own_submission(room,student,aid):
        work=student['works'].get(aid,{})
        if not work.get('pdfKey'):
            abort(404)
        raw=store.attachment(room['code'],work['pdfKey'])
        if not raw:
            abort(404)
        return app.response_class(raw,mimetype='application/pdf',headers={
            'Content-Disposition':f'attachment; filename="my-answer-{work["revision"]}.pdf"'})

    @app.get('/api/teacher/<code>/work/<sid>/<aid>/pdf')
    @protected('teacher')
    def download_submission(room,_,sid,aid):
        pupil=next((s for s in room['students'] if s['id']==sid),None)
        work=pupil['works'].get(aid,{}) if pupil else {}
        if not work.get('pdfKey'):
            abort(404)
        data=store.attachment(room['code'],work['pdfKey'])
        if not data:
            abort(404)
        return app.response_class(data,mimetype='application/pdf',headers={
            'Content-Disposition':'attachment; filename="submission-'+str(work['revision'])+'.pdf"'})


    @app.get('/api/teacher/<code>/work/<sid>/<aid>')
    @protected('teacher')
    def inspect_work(room, _, sid, aid):
        student = next((s for s in room['students'] if s['id'] == sid), None)
        assignment = next((a for a in room['assignments'] if a['id'] == aid), None)
        if not student or not assignment:
            abort(404)
        return jsonify(student={'id': sid, 'name': student['name']}, assignment=assignment, work=student['works'].get(aid))

    @app.post('/api/teacher/<code>/feedback/<sid>/<aid>')
    @protected('teacher', True)
    def feedback(room, _, sid, aid):
        student = next((s for s in room['students'] if s['id'] == sid), None)
        work = student['works'].get(aid) if student else None
        if not work or not work['submittedAt']:
            abort(409, 'นักเรียนยังไม่ได้ส่งงาน')
        data = body()
        if work.get('pdfKey') and data.get('revision')!=work.get('revision'):
            abort(409,'งานเปลี่ยนรุ่นแล้ว กรุณาเปิดตรวจใหม่')
        maximum=next(a for a in room['assignments'] if a['id']==aid).get('maxPoints',10)
        if data.get('returnForEdit') is True:
            work.update(feedback=string(data,'feedback',2000),score=None,returnedAt=now(),updatedAt=now(),submittedAt=None)
            return jsonify(ok=True)
        score = data.get('score')
        if score is not None and (type(score) not in (int, float) or not math.isfinite(score) or not 0 <= score <= maximum):
            abort(400, f'คะแนนต้องอยู่ระหว่าง 0 ถึง {maximum}')
        work.update(feedback=string(data, 'feedback', 2000, False), score=score, reviewedAt=now(),updatedAt=now())
        return jsonify(ok=True)

    @app.post('/api/teacher/<code>/end')
    @protected('teacher', True)
    def end(room, _):
        if room['active']:
            for student in room['students']:
                close_event(room, student, now(), 'lesson-ended')
                student['help'] = False
            room.update(active=False, endedAt=now())
        return jsonify(ok=True)

    @app.get('/api/teacher/<code>/qr')
    @protected('teacher')
    def qr(room, _):
        base = app.config['PUBLIC_URL'] or request.host_url.rstrip('/')
        svg = qrcode.make(f'{base}/join/{room["code"]}', image_factory=qrcode.image.svg.SvgPathImage)
        return app.response_class(svg.to_string(), mimetype='image/svg+xml')

    @app.get('/api/teacher/<code>/export')
    @protected('teacher')
    def export(room, _):
        stream = io.StringIO()
        writer = csv.writer(stream)
        writer.writerow(['ชื่อ', 'เวลาออก', 'เวลาที่บันทึกได้ (วินาที)', 'สิ้นสุด', 'เหตุผลจากนักเรียน'])
        students = {s['id']: s for s in room['students']}
        def safe(value):
            value = str(value)
            return "'" + value if value.lstrip().startswith(('=', '+', '-', '@')) else value
        for event in room['events']:
            view = event_view(event, students[event['studentId']], now())
            writer.writerow([safe(event['name']), time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(event['start'])), view['duration'], event['endReason'] or ('connection-unknown' if view['uncertain'] else 'ongoing'), safe(event['reason'])])
        return app.response_class('\ufeff' + stream.getvalue(), mimetype='text/csv', headers={'Content-Disposition': f'attachment; filename="fusco-focus-{room["code"]}.csv"'})

    @app.get('/classroom')
    @app.get('/join/<code>')
    @app.get('/teacher/<code>')
    @app.get('/student/<code>')
    def index(code=None):
        return send_from_directory(app.static_folder, 'index.html')

    return app


if __name__ == '__main__':
    create_app().run(host=os.environ.get('HOST', '127.0.0.1'), port=int(os.environ.get('PORT', 8091)), debug=False)
