# Fusco Focus — deployment runbook

Repository: https://github.com/kla2009k/Fusco_Focus

## Status — 2026-09-06

- Source code pushed to `main`.
- 14 backend tests passed, including HTTPS sessions, origin checks and demo-storage disclosure.
- All 11 pinned runtime packages checked with pip-audit: no known vulnerabilities reported at the time of this check.
- The user selected **Render Free**. The creation form uses Singapore, Free 512 MB / 0.1 CPU, no disk, Python 3.14.3 and `/api/health`.
- Displayed base compute price: **$0/month**. Free-tier bandwidth/build/runtime limits still apply.
- Live endpoint: https://fusco-focus.onrender.com/ (service `srv-daeloatbedkc73doon40`). Initial deployment and HTTPS classroom smoke check succeeded.

## Release preparation

- Python + Flask + Waitress application; no JavaScript build step.
- `main` is the release source.
- Build command: `pip install -r requirements.txt`
- Start command: `python run.py`
- Health check: `/api/health`
- Render provides `PORT`, `RENDER`, and `RENDER_EXTERNAL_URL`. The app binds to `0.0.0.0` on Render and sets HTTPS cookies using its public URL.
- No teacher keys, student work, local databases or local `.env` are in the repository.

## Approved storage choice

The included `render.yaml` specifies a **Free web service with no persistent disk**, as explicitly selected by the user.

SQLite is stored at `/tmp/fusco-focus/fusco.db`; `EPHEMERAL_DEMO=1` records this mode in the health API. The visible demo banner was removed at the user's request. This filesystem does not preserve classrooms across a Render restart, redeploy or idle spin-down. Do not use the deployment as the sole copy of real student work.

## Deploy through Render

1. Connect the repository above to a Python web service.
2. Select Singapore for users in Thailand, where available.
3. Use the build/start/health-check values above.
4. Choose the approved compute/storage plan.
5. Set `DATABASE_PATH=/tmp/fusco-focus/fusco.db` and `EPHEMERAL_DEMO=1`; do not attach a paid disk.
6. If using a custom domain, set `PUBLIC_URL=https://your-domain` (no trailing route). Otherwise Render's automatic external URL is used.
7. Start deployment and inspect build logs followed by runtime logs.
8. Verify HTTPS and `/api/health` reporting `status: ok` and `ephemeralDemo: true`.

## Live acceptance check

Run only against a deployment you own. The test creates a clearly labelled synthetic classroom and ends it when complete.

```powershell
.venv/Scripts/python.exe scripts/smoke_live.py https://YOUR-SERVICE.onrender.com
```

This verifies teacher/student sessions, assignment creation, pen/text submission, feedback, hidden-page alert, explanation, return and ending the lesson. Its private recovery state is saved under ignored `artifacts/`, never in a URL or console output.

Also test the public page in a browser, scan the teacher's QR and verify it resolves to the public `/join/ROOMCODE` link, not localhost. The following check is **only for a future persistent-storage deployment**, not the selected Free deployment (where a restart is expected to lose the database):

```powershell
.venv/Scripts/python.exe scripts/smoke_live.py https://YOUR-SERVICE.onrender.com --verify-restart
```

## Monitoring and rollback

- Render health check: `/api/health`; inspect service logs for failures.
- If a release breaks classroom creation, student submissions or presence status, redeploy the last verified commit from Render's Manual Deploy controls.
- A Free deployment rollback/redeploy may erase its temporary database. Export any needed demonstration records first.
- This first release has no schema migration beyond `CREATE TABLE IF NOT EXISTS`; rolling the code back does not intentionally delete classroom data.
- Prefer deployments between lessons. Keep a verified SQLite backup before later data-model changes.

## Current limits

Single service instance; small-pilot JSON room storage; no verified school accounts, automatic retention or full-class load certification. See README and VERIFICATION for the tested scope. A successful deployment is not a claim of tamper-proof attention monitoring.
