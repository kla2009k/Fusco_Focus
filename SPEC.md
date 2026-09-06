# Fusco Focus — first working classroom

Thai-first responsive classroom app. Ink-green, warm paper, lime accents; a quiet notebook for students and a live classroom overview for teachers.

## Accepted scope
- Teacher creates a room, shares a student QR/link, creates text/image worksheets, views student presence, reviews submitted writing, gives feedback, ends the lesson and exports its event summary.
- Student joins by room code/name, sees the tracking disclosure, writes text and pen strokes, autosaves, submits, requests help, adds an explanation to absence events and uses an in-app calculator.
- Page Visibility events report hidden/visible; server timestamps and heartbeats determine freshness. Alert threshold 10 seconds, disconnected threshold 25 seconds. Unknown connectivity must never imply game-playing. No tracking after lesson ends.
- Drawing supports up to 20 sheets per assignment, pen/custom color, highlighter, straight lines, whole-stroke eraser, undo/redo, paper patterns and image-worksheet annotation. Zoom/pan, stylus-only input mode, expanded writing view and per-page PNG export support classroom use. Teacher review renders all pages. Mini-game is a small optional arithmetic practice tool, not an assessed quiz.
- Scientific calculator uses a bounded expression parser, explicit DEG/RAD, trig/inverse trig, log/ln, powers, roots, factorial, constants, previous answer and session history.
- Remove the fixed free-demo banner at the user's request. Temporary storage remains documented for the owner and exposed in the health endpoint.
- SQLite persistence, same-origin API, HttpOnly role-scoped session cookies, random room access keys. Student names are self-declared, not verified school identities. Teacher recovery key is shown only on creation.

## Delivery and limits
Build and verify locally first. On 2026-09-06, the user authorized pushing to kla2009k/Fusco_Focus and deployment. Paid hosting still requires a concrete cost approval. Persistent SQLite on Render needs a persistent disk. GitHub Pages alone cannot run this server.
Do not claim attention detection, knowledge of outside applications, tamper-proof attendance or guaranteed delivery after the browser suspends. Live updates poll every 2 seconds. A stale heartbeat means unknown status even if the last reported state was hidden.

## Verification
Exercise real API/SQLite and separate teacher/student browser contexts: room isolation, private work, hidden/visible transitions, duplicate and stale event sequencing, offline cutoff, end-of-class, drawing save/reload, submission, feedback, QR/link and responsive layouts.
