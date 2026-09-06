# Verification — 2026-09-06

## Passed

- 16 backend tests using real Flask routes and temporary SQLite databases: role permissions, teacher recovery, consent, duplicate/out-of-order visibility packets, alert threshold, stale connection cutoff, lesson-end tracking stop, assignment/submission/feedback, student isolation, malformed drawing/image rejection, submission lock, restart persistence, safe CSV export, private QR, HTTPS/origin security, health mode, session probe and light polling. New checks cover multi-page submission/review and rejection of malformed page/tool data.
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

Initial public deployment and HTTPS smoke verification succeeded at https://fusco-focus.onrender.com/. No full-class concurrent load test or school identity integration has been performed. SQLite room JSON storage is intentionally a small-pilot implementation. See README for capacity, persistence and data-management limitations.

## Notebook and calculator update

- Scientific parser tests cover precedence, right-associative powers, unary signs, factorial, roots/logs, DEG/RAD, previous answer, malformed expressions, invalid domains, overflow and rejection of code-like input.
- Browser acceptance covers two-page saving/reload, highlighter and paper selection, teacher review of both pages, undo/redo, PNG export and responsive layout. Expanded drawing, zoom/pan and image-backed pages are included in the extended flow.
- Pen sampling uses feature-detected coalesced pointer events with a fallback; see [MDN PointerEvent documentation](https://developer.mozilla.org/en-US/docs/Web/API/PointerEvent/getCoalescedEvents). PNG export uses [Canvas toBlob](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob).
- Physical stylus, palm behavior and Safari/iPad testing remain unverified. This is a classroom notebook, not feature parity with Goodnotes: PDF import, OCR, lasso/object editing and account sync are not included.

## Run again

```powershell
.venv/Scripts/python.exe -m unittest discover -s tests -v
python tests/browser_flow.py
node --test tests/calculator.test.mjs
.venv/Scripts/python.exe -m pip check
```

The browser test needs the development dependencies/Chromium described in README. It creates disposable temporary databases and saves screenshots in ignored `artifacts/`.
