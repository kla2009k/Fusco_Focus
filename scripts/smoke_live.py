"""Run a synthetic classroom flow against the deployment you own.

The private recovery key is saved only under ignored artifacts/ for a later
restart-persistence check. It is never printed or included in a URL.
"""
import argparse
import http.cookiejar
import json
import time
import urllib.request
from pathlib import Path


class Client:
    def __init__(self, base):
        self.base = base.rstrip('/')
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def call(self, path, data=None):
        payload = json.dumps(data).encode() if data is not None else None
        request = urllib.request.Request(self.base + '/api' + path, data=payload,
                                         headers={'Content-Type': 'application/json', 'X-Fusco-Focus': '1', 'Origin': self.base})
        with self.opener.open(request, timeout=90) as response:
            return json.load(response)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('url')
    parser.add_argument('--verify-restart', action='store_true')
    args = parser.parse_args()
    saved_path = Path(__file__).resolve().parents[1] / 'artifacts' / 'live-smoke-private.json'
    teacher, student = Client(args.url), Client(args.url)
    assert teacher.call('/health')['status'] == 'ok'
    if args.verify_restart:
        saved = json.loads(saved_path.read_text(encoding='utf-8'))
        assert saved['origin'] == args.url.rstrip('/'), 'Saved state belongs to another deployment'
        code = saved['code']
        teacher.call(f'/rooms/{code}/recover', {'key': saved['key']})
        work = teacher.call(f'/teacher/{code}/work/{saved["studentId"]}/{saved["assignmentId"]}')['work']
        assert work['text'] == '2x = 8, x = 4' and work['score'] == 10
        print('PASS: classroom, work and feedback survived service restart')
        return
    room = teacher.call('/rooms', {'name': 'Deployment verification · synthetic data', 'teacher': 'Fusco test teacher'})
    code = room['code']
    student.call(f'/rooms/{code}/join', {'name': 'Fusco test student', 'consent': True})
    assignment = teacher.call(f'/teacher/{code}/assignments', {'title': 'Deployment test worksheet', 'instructions': 'Solve 2x + 4 = 12', 'image': ''})
    aid = assignment['id']
    student.call(f'/student/{code}/work/{aid}', {'text': '2x = 8, x = 4', 'strokes': [{'color': '#244b40', 'width': 3, 'points': [[10, 10], [30, 30]]}], 'submit': True})
    sid = student.call(f'/student/{code}')['me']['id']
    teacher.call(f'/teacher/{code}/feedback/{sid}/{aid}', {'score': 10, 'feedback': 'Deployment verification passed'})
    assert student.call(f'/student/{code}')['works'][aid]['score'] == 10
    student.call(f'/student/{code}/presence', {'visible': False, 'seq': 1, 'page': 'Deployment test worksheet'})
    time.sleep(11)
    snapshot = teacher.call(f'/teacher/{code}')
    assert snapshot['students'][0]['alert'] is True
    event = snapshot['events'][0]
    student.call(f'/student/{code}/reason/{event["id"]}', {'reason': 'Synthetic deployment test'})
    student.call(f'/student/{code}/presence', {'visible': True, 'seq': 2, 'page': 'Deployment test worksheet'})
    assert teacher.call(f'/teacher/{code}')['students'][0]['status'] == 'visible'
    teacher.call(f'/teacher/{code}/end', {})
    assert student.call(f'/student/{code}')['room']['active'] is False
    saved_path.parent.mkdir(exist_ok=True)
    saved_path.write_text(json.dumps({'origin': args.url.rstrip('/'), 'code': code, 'key': room['key'], 'studentId': sid, 'assignmentId': aid}), encoding='utf-8')
    print('PASS: HTTPS room/join, worksheet, pen/text submission, feedback, hidden alert, explanation, return and end lesson')
    print('Synthetic test room:', code)
    print('Private recovery state saved under ignored artifacts/ for restart verification')


if __name__ == '__main__':
    main()
