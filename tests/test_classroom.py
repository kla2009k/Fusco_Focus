import json
import tempfile
import unittest
from contextlib import closing
from pathlib import Path

from app import create_app


class ClassroomTests(unittest.TestCase):
    def test_notebook_pages_roundtrip_and_light_poll_excludes_ink(self):
        self.room(); self.join()
        aid = self.post(self.teacher, f'/api/teacher/{self.code}/assignments', {'title': 'Notebook', 'instructions': 'Write'}).json['id']
        pages = [{'paper': 'grid', 'strokes': [{'color': '#ffcc00', 'width': 20, 'tool': 'highlight', 'points': [[10, 20], [60, 20]]}]}, {'paper': 'lined', 'strokes': []}]
        result = self.post(self.student, f'/api/student/{self.code}/work/{aid}', {'text': 'Two pages', 'pages': pages, 'submit': True})
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json['work'].get('pages'), pages)
        sid = self.snapshot()['students'][0]['id']
        self.assertEqual(self.teacher.get(f'/api/teacher/{self.code}/work/{sid}/{aid}').json['work']['pages'], pages)
        self.assertNotIn('pages', self.student.get(f'/api/student/{self.code}?light=1').json['works'][aid])

    def test_notebook_rejects_invalid_page_data(self):
        self.room(); self.join()
        aid = self.post(self.teacher, f'/api/teacher/{self.code}/assignments', {'title': 'Notebook', 'instructions': 'Write'}).json['id']
        for pages in [[], [{'paper': 'evil', 'strokes': []}], [{'paper': 'blank', 'strokes': []}]*21, [{'paper':'grid','strokes':[{'color':'#112233','width':3,'tool':'script','points':[[1,2]]}]}]]:
            self.assertEqual(self.post(self.student, f'/api/student/{self.code}/work/{aid}', {'pages': pages}).status_code, 400)

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.now = 1000.0
        self.config = {'TESTING': True, 'DATABASE': str(Path(self.tmp.name) / 'test.db'), 'CLOCK': lambda: self.now}
        self.app = create_app(self.config)
        self.teacher = self.app.test_client()
        self.student = self.app.test_client()

    def tearDown(self):
        self.tmp.cleanup()

    def post(self, client, path, data):
        return client.post(path, json=data, headers={'X-Fusco-Focus': '1'})

    def room(self):
        response = self.post(self.teacher, '/api/rooms', {'name': 'คณิตศาสตร์ ม.4/1', 'teacher': 'ครูเมย์'})
        self.assertEqual(response.status_code, 201)
        self.code = response.json['code']
        return response.json

    def join(self, client=None, name='ต้นกล้า'):
        return self.post(client or self.student, f'/api/rooms/{self.code}/join', {'name': name, 'consent': True})

    def beat(self, visible, seq, **extra):
        return self.post(self.student, f'/api/student/{self.code}/presence', {'visible': visible, 'seq': seq, 'page': 'ใบงาน', **extra})

    def snapshot(self):
        return self.teacher.get(f'/api/teacher/{self.code}').json

    def test_private_pdf(self):
        import io
        self.room();self.join()
        url=f'/api/teacher/{self.code}/assignments'
        def upload(data):
            return self.teacher.post(url,data={'title':'PDF','instructions':'Read','pdf':(io.BytesIO(data),'file.pdf')},headers={'X-Fusco-Focus':'1'})
        self.assertEqual(upload(b'bad').status_code,400)
        data=b'%PDF-1.7\n'+b'0'*2100000+b'%%EOF'
        result=upload(data)
        self.assertEqual(result.status_code,201)
        path=f'/api/student/{self.code}/assignment/'+result.json['id']+'/pdf'
        self.assertEqual(self.app.test_client().get(path).status_code,401)
        r=self.student.get(path)
        self.assertEqual(r.data,data)
        self.assertEqual(r.headers['Cache-Control'],'no-store')
        self.assertLess(len(self.student.get(f'/api/student/{self.code}?light=1').data),10000)

    def test_room_requires_private_teacher_access_and_explicit_disclosure(self):
        room = self.room()
        self.assertNotIn('key', json.dumps(self.app.test_client().get(f'/api/rooms/{self.code}').json))
        self.assertEqual(self.student.get(f'/api/teacher/{self.code}').status_code, 401)
        bad = self.post(self.student, f'/api/rooms/{self.code}/join', {'name': 'A', 'consent': False})
        self.assertEqual(bad.status_code, 400)
        self.assertEqual(self.join().status_code, 201)
        self.assertEqual(self.student.get(f'/api/teacher/{self.code}').status_code, 401)
        recovery = self.app.test_client()
        self.assertEqual(self.post(recovery, f'/api/rooms/{self.code}/recover', {'key': room['key']}).status_code, 200)
        self.assertEqual(recovery.get(f'/api/teacher/{self.code}').status_code, 200)

    def test_hidden_deduplicates_delayed_packets_and_times_return(self):
        self.room(); self.join()
        self.beat(False, 1)
        self.now = 1012
        self.beat(False, 2)
        snap = self.snapshot()
        self.assertEqual(snap['students'][0]['status'], 'hidden')
        self.assertTrue(snap['students'][0]['alert'])
        self.assertEqual(len(snap['events']), 1)
        self.beat(True, 1)  # delayed packet cannot overwrite latest state
        self.assertEqual(self.snapshot()['students'][0]['status'], 'hidden')
        self.now = 1015
        self.beat(True, 3)
        self.assertEqual(self.snapshot()['events'][0]['duration'], 15)
        self.assertEqual(self.snapshot()['students'][0]['status'], 'visible')

    def test_lost_connection_is_unknown_and_does_not_inflate_hidden_time(self):
        self.room(); self.join(); self.beat(False, 1)
        self.now = 1040
        snap = self.snapshot()
        self.assertEqual(snap['students'][0]['status'], 'offline')
        self.assertFalse(snap['students'][0]['alert'])
        self.now = 1100
        self.beat(True, 2)
        self.assertEqual(self.snapshot()['events'][0]['duration'], 25)
        self.assertEqual(self.snapshot()['events'][0]['endReason'], 'connection')

    def test_end_lesson_stops_tracking_and_rejects_new_students(self):
        self.room(); self.join(); self.beat(False, 1)
        self.now = 1011
        self.assertEqual(self.post(self.teacher, f'/api/teacher/{self.code}/end', {}).status_code, 200)
        self.now = 1090
        self.beat(False, 2)
        snap = self.snapshot()
        self.assertEqual(snap['students'][0]['status'], 'ended')
        self.assertEqual(snap['events'][0]['duration'], 11)
        self.assertEqual(self.join(self.app.test_client(), 'ใหม่').status_code, 409)

    def test_student_work_is_private_persistent_and_reviewable(self):
        self.room(); self.join()
        other = self.app.test_client(); self.join(other, 'พลอย')
        assignment = self.post(self.teacher, f'/api/teacher/{self.code}/assignments', {'title': 'สมการ', 'instructions': 'หา x', 'image': ''})
        self.assertEqual(assignment.status_code, 201)
        aid = assignment.json['id']
        body = {'text': 'x = 4', 'strokes': [{'color': '#244b40', 'width': 3, 'points': [[10, 20], [30, 40]]}], 'submit': True}
        saved = self.post(self.student, f'/api/student/{self.code}/work/{aid}', body)
        self.assertEqual(saved.status_code, 200)
        own = self.student.get(f'/api/student/{self.code}').json
        self.assertEqual(own['works'][aid]['text'], 'x = 4')
        theirs = other.get(f'/api/student/{self.code}').json
        self.assertNotIn('x = 4', json.dumps(theirs))
        sid = own['me']['id']
        reviewed = self.post(self.teacher, f'/api/teacher/{self.code}/feedback/{sid}/{aid}', {'feedback': 'ถูกต้องแล้ว', 'score': 9})
        self.assertEqual(reviewed.status_code, 200)
        self.assertEqual(self.student.get(f'/api/student/{self.code}').json['works'][aid]['score'], 9)
        fresh_app = create_app(self.config)
        with fresh_app.app_context():
            import sqlite3
            with closing(sqlite3.connect(self.config['DATABASE'])) as db:
                self.assertIn('x = 4', db.execute('select data from rooms').fetchone()[0])

    def test_cross_site_mutations_and_invalid_payloads_are_rejected(self):
        self.room(); self.join()
        response = self.teacher.post(f'/api/teacher/{self.code}/end', json={}, headers={'Origin': 'https://evil.example'})
        self.assertEqual(response.status_code, 403)
        self.assertEqual(self.beat('yes', 1).status_code, 400)
        self.assertEqual(self.post(self.teacher, f'/api/teacher/{self.code}/assignments', {'title': '', 'instructions': ''}).status_code, 400)

    def test_reasons_and_assignments_cannot_be_changed_by_other_students(self):
        self.room(); self.join(); self.beat(False, 1)
        other = self.app.test_client(); self.join(other, 'พลอย')
        eid = self.snapshot()['events'][0]['id']
        endpoint = f'/api/student/{self.code}/reason/{eid}'
        self.assertEqual(self.post(other, endpoint, {'reason': 'spoof'}).status_code, 404)
        self.assertEqual(self.post(self.student, endpoint, {'reason': 'เปิดเอกสาร'}).status_code, 200)
        self.assertEqual(self.snapshot()['events'][0]['reason'], 'เปิดเอกสาร')
        self.assertEqual(self.post(self.student, f'/api/teacher/{self.code}/assignments', {'title': 'spoof', 'instructions': 'x'}).status_code, 401)

    def test_submission_is_locked_and_recovery_survives_server_restart(self):
        room = self.room(); self.join()
        aid = self.post(self.teacher, f'/api/teacher/{self.code}/assignments', {'title': 'โจทย์', 'instructions': 'ตอบ'}).json['id']
        url = f'/api/student/{self.code}/work/{aid}'
        self.assertEqual(self.post(self.student, url, {'text': 'คำตอบเดิม', 'strokes': [], 'submit': True}).status_code, 200)
        self.assertEqual(self.post(self.student, url, {'text': 'เปลี่ยนแล้ว', 'strokes': []}).status_code, 409)
        recovered = create_app(self.config).test_client()
        self.assertEqual(self.post(recovered, f'/api/rooms/{self.code}/recover', {'key': room['key']}).status_code, 200)
        sid = self.snapshot()['students'][0]['id']
        self.assertEqual(recovered.get(f'/api/teacher/{self.code}/work/{sid}/{aid}').json['work']['text'], 'คำตอบเดิม')

    def test_invalid_drawing_and_svg_image_are_rejected(self):
        self.room(); self.join()
        self.assertEqual(self.post(self.teacher, f'/api/teacher/{self.code}/assignments', {'title': 'X', 'instructions': 'x', 'image': 'data:image/svg+xml;base64,PHN2Zz4='}).status_code, 400)
        aid = self.post(self.teacher, f'/api/teacher/{self.code}/assignments', {'title': 'X', 'instructions': 'x'}).json['id']
        response = self.post(self.student, f'/api/student/{self.code}/work/{aid}', {'text': '', 'strokes': [{'color': '#112233', 'width': 3, 'points': [[float('nan'), 1]]}]})
        self.assertEqual(response.status_code, 400)

    def test_csv_neutralizes_formulas_and_qr_is_private(self):
        self.room(); self.join(name='=1+2'); self.beat(False, 1)
        data = self.teacher.get(f'/api/teacher/{self.code}/export').get_data(as_text=True)
        self.assertIn("'=1+2", data)
        self.assertEqual(self.student.get(f'/api/teacher/{self.code}/qr').status_code, 401)
        self.assertEqual(self.teacher.get(f'/api/teacher/{self.code}/qr').mimetype, 'image/svg+xml')

    def test_session_probe_has_no_private_data_and_detects_existing_join(self):
        self.room()
        response = self.student.get(f'/api/student/{self.code}/session')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json, {'authenticated': False})
        self.join()
        self.assertEqual(self.student.get(f'/api/student/{self.code}/session').json, {'authenticated': True})

    def test_light_poll_omits_large_work_but_keeps_feedback(self):
        self.room(); self.join()
        aid = self.post(self.teacher, f'/api/teacher/{self.code}/assignments', {'title': 'โจทย์', 'instructions': 'ตอบ'}).json['id']
        self.post(self.student, f'/api/student/{self.code}/work/{aid}', {'text': 'คำตอบ', 'strokes': [], 'submit': True})
        result = self.student.get(f'/api/student/{self.code}?light=1').json
        self.assertNotIn('text', result['works'][aid])
        self.assertNotIn('strokes', result['works'][aid])
        self.assertNotIn('image', result['assignments'][0])
        self.assertIn('feedback', result['works'][aid])

    def test_https_deployment_uses_secure_sessions_and_origin_checks(self):
        public = 'https://fusco-focus.example'
        app = create_app(self.config | {'PUBLIC_URL': public})
        client = app.test_client()
        response = client.post('/api/rooms', base_url=public, json={'name': 'Deployment check', 'teacher': 'Test teacher'}, headers={'Origin': public})
        self.assertEqual(response.status_code, 201)
        cookie = response.headers['Set-Cookie']
        for flag in ('Secure', 'HttpOnly', 'SameSite=Strict'):
            self.assertIn(flag, cookie)
        code = response.json['code']
        self.assertEqual(client.get(f'/api/teacher/{code}', base_url=public).status_code, 200)
        self.assertEqual(client.post(f'/api/teacher/{code}/end', base_url=public, json={}, headers={'Origin': 'https://another.example'}).status_code, 403)
        self.assertIn('max-age=', response.headers['Strict-Transport-Security'])

    def test_free_demo_discloses_temporary_storage(self):
        demo = create_app(self.config | {'EPHEMERAL_DEMO': True}).test_client()
        self.assertTrue(demo.get('/api/health').json.get('ephemeralDemo'))
        self.assertFalse(self.teacher.get('/api/health').json.get('ephemeralDemo'))


if __name__ == '__main__':
    unittest.main()
