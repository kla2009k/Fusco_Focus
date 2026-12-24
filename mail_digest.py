"""Operator-only daily digest. No HTTP send endpoint or recipient supplied by students.
Export a preview by default. Transport requires a verified, opt-in roster and explicit --send.
"""
from contextlib import closing
import argparse
from datetime import datetime, timezone
from email.message import EmailMessage
import json
import os
from pathlib import Path
import smtplib
import sqlite3
import ssl
import time


def summary(room, pupil, now):
    counts = dict(new=0, due=0, returned=0, reviewed=0)
    for task in room['assignments']:
        work = pupil['works'].get(task['id'], {})
        if work.get('returnedAt'):
            counts['returned'] += 1
        elif work.get('submittedAt'):
            if (work.get('reviewedAt') or 0) > now-86400:
                counts['reviewed'] += 1
        elif task.get('dueAt') and now < task['dueAt'] <= now+86400:
            counts['due'] += 1
        elif room['active'] and task['createdAt'] > now-86400:
            counts['new'] += 1
    return counts


def message(counts, recipient, sender, origin):
    mail = EmailMessage()
    mail['From'], mail['To'] = sender, recipient
    mail['Subject'] = 'Fusco · สรุปงานประจำวัน'
    mail.set_content('งานใหม่ {new} · ครบกำหนดใน 24 ชม. {due} · คืนให้แก้ {returned} · ตรวจแล้ว {reviewed}'.format(**counts)
                     + '\nเปิดในเบราว์เซอร์เดิม: '+origin.rstrip('/')+'/classroom#work'
                     + '\nหากต้องการหยุดรับ กรุณาติดต่อผู้ดูแลที่ส่งอีเมลนี้')
    return mail


def dispatch(store, roster, out, sender, origin, transport=None):
    out.mkdir(parents=True, exist_ok=True)
    now = time.time()
    day = datetime.fromtimestamp(now, timezone.utc).date().isoformat()
    with closing(sqlite3.connect(out/'delivery.db')) as db, db:
        db.execute('CREATE TABLE IF NOT EXISTS sent (day TEXT, room TEXT, sid TEXT, PRIMARY KEY(day,room,sid))')
        for index, entry in enumerate(roster):
            if entry.get('verified') is not True or entry.get('optIn') is not True:
                continue
            code, sid = entry['room'], entry['studentId']
            with store.room(code) as room:
                if not room:
                    continue
                pupil=next((s for s in room['students'] if s['id']==sid),None)
                if not pupil:
                    continue
                counts=summary(room,pupil,now)
            if not sum(counts.values()):
                continue
            mail=message(counts,entry['email'],sender,origin)
            if transport is None:
                (out/f'preview-{index}.eml').write_bytes(mail.as_bytes())
            elif db.execute('INSERT OR IGNORE INTO sent VALUES (?,?,?)',(day,code,sid)).rowcount:
                transport(mail)
                db.commit()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--send',action='store_true')
    args=parser.parse_args()
    from postgres_store import PostgresStore
    backend=PostgresStore(os.environ['FUSCO_DATABASE_URL'])
    roster=json.loads(Path('data/verified-roster.json').read_text('utf8'))
    def smtp(mail):
        with smtplib.SMTP_SSL(os.environ['SMTP_HOST'],465,context=ssl.create_default_context(),timeout=15) as client:
            client.login(os.environ['SMTP_USER'],os.environ['SMTP_PASSWORD'])
            client.send_message(mail)
    dispatch(backend,roster,Path('data/mail'),os.environ['SMTP_FROM'],os.environ['PUBLIC_URL'],smtp if args.send else None)
