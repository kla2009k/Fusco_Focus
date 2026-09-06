# Verification — 2026-09-06

## Passed

- 12 backend tests using real Flask routes and temporary SQLite databases: role permissions, teacher recovery, consent, duplicate/out-of-order visibility packets, alert threshold, stale connection cutoff, lesson-end tracking stop, assignment/submission/feedback, student isolation, malformed drawing/image rejection, submission lock, restart persistence, safe CSV export, private QR, session probe and light polling.
- Real Chromium with separate teacher/student browser contexts: create room, display QR/share link, join room, create worksheet, type and draw, automatic save, offline draft save failure and reconnect recovery, reload and confirm text AND nonempty pen pixels persist, submit, review and return a score/comment.
- Calculator result 7 × 8 = 56 and five arithmetic-practice questions scored 5/5.
- Actual navigation away from the student page triggered pagehide/sendBeacon; teacher displayed hidden status and an alert after the grace period. Returning changed the state back to visible. Student explanation appeared on the teacher dashboard.
- Browser network offline simulation exceeded the heartbeat timeout; teacher displayed disconnected rather than hidden. Reconnection restored visible status.
- End lesson propagated to the student screen.
- Teacher/student layouts checked for horizontal overflow at 320, 768, 1024 and 1440 CSS pixels. Desktop and 390px student screenshots were visually reviewed. Thai font files are self-hosted.
- No uncaught JavaScript page errors in the acceptance flow. Deliberate offline requests fail as expected and are surfaced in the UI.
- QR screenshot decoded with OpenCV to the exact local student join URL.
- Python compilation and JavaScript syntax checks passed. Installed runtime dependency consistency checked with pip.

## Boundaries of this evidence

The browser suite runs Chromium on Windows, not physical iPads/iPhones or every mobile browser. The real leave-page test covers navigation; backend tests cover visibility event handling. Tab switching / OS suspension behavior on physical devices still needs classroom-device testing. This is not an attention detector or tamper-resistant proctoring system.

No full-class concurrent load test, school identity integration or public deployment has been performed. SQLite room JSON storage is intentionally a small-pilot implementation. See README for capacity, persistence and data-management limitations.

## Run again

```powershell
.venv/Scripts/python.exe -m unittest discover -s tests -v
python tests/browser_flow.py
.venv/Scripts/python.exe -m pip check
```

The browser test needs the development dependencies/Chromium described in README. It creates disposable temporary databases and saves screenshots in ignored `artifacts/`.
