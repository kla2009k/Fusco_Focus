"""Visibility is evidence about a page, never evidence of student attention."""
import secrets

DISCONNECTED_AFTER = 25
ALERT_AFTER = 10


def open_event(room, student):
    return next((e for e in reversed(room['events']) if e['studentId'] == student['id'] and e['end'] is None), None)


def close_event(room, student, now, reason):
    event = open_event(room, student)
    if event:
        cutoff = student['lastSeen'] + DISCONNECTED_AFTER
        event['end'] = min(now, cutoff)
        event['endReason'] = 'connection' if cutoff < now else reason


def update_presence(room, student, visible, seq, page, now):
    if not room['active'] or seq <= student['seq']:
        return
    stale = now - student['lastSeen'] > DISCONNECTED_AFTER
    if stale:
        close_event(room, student, now, 'connection')
    if visible:
        close_event(room, student, now, 'returned')
    elif open_event(room, student) is None:
        room['events'].append({'id': secrets.token_hex(8), 'studentId': student['id'], 'name': student['name'],
                               'start': now, 'end': None, 'endReason': None, 'reason': ''})
    student.update(visible=visible, seq=seq, page=page, lastSeen=now)


def event_view(event, student, now):
    result = dict(event)
    end = event['end'] if event['end'] is not None else min(now, student['lastSeen'] + DISCONNECTED_AFTER)
    result['duration'] = max(0, round(end - event['start'], 1))
    result['uncertain'] = event['endReason'] == 'connection' or (event['end'] is None and now - student['lastSeen'] > DISCONNECTED_AFTER)
    return result


def student_view(room, student, now):
    status = 'ended' if not room['active'] else ('offline' if now - student['lastSeen'] > DISCONNECTED_AFTER else ('visible' if student['visible'] else 'hidden'))
    events = [event_view(e, student, now) for e in room['events'] if e['studentId'] == student['id']]
    current = open_event(room, student)
    return {k: student[k] for k in ('id', 'name', 'page', 'lastSeen', 'help', 'seq')} | {
        'status': status,
        'alert': status == 'hidden' and current is not None and now - current['start'] >= ALERT_AFTER,
        'awaySeconds': sum(e['duration'] for e in events),
        'awayCount': len([e for e in events if e['duration'] >= ALERT_AFTER]),
        'submitted': len([w for w in student['works'].values() if w['submittedAt']]),
        'currentAway': round(now - current['start']) if current and status == 'hidden' else 0,
    }
