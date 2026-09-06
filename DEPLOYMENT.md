# Fusco Focus — deployment runbook

Repository: https://github.com/kla2009k/Fusco_Focus

## Status — 2026-09-06

- Source code pushed to `main`.
- 13 backend tests passed, including HTTPS sessions, origin checks and persistence.
- All 11 pinned runtime packages checked with pip-audit: no known vulnerabilities reported at the time of this check.
- Render creation form prepared in Singapore, using the 512 MB / 0.5 CPU compute selection, 1 GB disk, Python 3.14.3, the commands below and `/api/health`.
- The displayed recurring base price is $7/month compute + $0.25/month disk = $7.25/month, before any applicable taxes or usage overages.
- **No service has been created yet. Awaiting the user's storage/hosting-cost decision. There is no public app URL yet.**

## Release preparation

- Python + Flask + Waitress application; no JavaScript build step.
- `main` is the release source.
- Build command: `pip install -r requirements.txt`
- Start command: `python run.py`
- Health check: `/api/health`
- Render provides `PORT`, `RENDER`, and `RENDER_EXTERNAL_URL`. The app binds to `0.0.0.0` on Render and sets HTTPS cookies using its public URL.
- No teacher keys, student work, local databases or local `.env` are in the repository.

## Storage choice (must be selected before creation)

The included `render.yaml` specifies a **paid Starter web service with a 1 GB persistent disk**. Applying it creates billable resources. Do not apply the Blueprint without checking the displayed price and accepting that cost.

SQLite must be stored under the disk mount, with `DATABASE_PATH=/var/data/fusco.db` and the disk mounted at `/var/data`. An ordinary temporary filesystem does not preserve the classroom across a Render restart or idle spin-down. A free, temporary demo must explicitly disclose that limitation and use a different configuration.

## Deploy through Render

1. Connect the repository above to a Python web service.
2. Select Singapore for users in Thailand, where available.
3. Use the build/start/health-check values above.
4. Choose the approved compute/storage plan.
5. For persistent SQLite, add the disk and database path before the first real lesson.
6. If using a custom domain, set `PUBLIC_URL=https://your-domain` (no trailing route). Otherwise Render's automatic external URL is used.
7. Start deployment and inspect build logs followed by runtime logs.
8. Verify HTTPS and `/api/health` returning `{"app":"Fusco Focus","status":"ok"}`.

## Live acceptance check

Run only against a deployment you own. The test creates a clearly labelled synthetic classroom and ends it when complete.

```powershell
.venv/Scripts/python.exe scripts/smoke_live.py https://YOUR-SERVICE.onrender.com
```

This verifies teacher/student sessions, assignment creation, pen/text submission, feedback, hidden-page alert, explanation, return and ending the lesson. Its private recovery state is saved under ignored `artifacts/`, never in a URL or console output.

Also test the public page in a browser, scan the teacher's QR and verify it resolves to the public `/join/ROOMCODE` link, not localhost. For a persistent deployment, restart the service and run:

```powershell
.venv/Scripts/python.exe scripts/smoke_live.py https://YOUR-SERVICE.onrender.com --verify-restart
```

## Monitoring and rollback

- Render health check: `/api/health`; inspect service logs for failures.
- If a release breaks classroom creation, student submissions or presence status, redeploy the last verified commit from Render's Manual Deploy controls.
- Preserve the persistent disk during rollback. Do not delete it or switch the database path.
- This first release has no schema migration beyond `CREATE TABLE IF NOT EXISTS`; rolling the code back does not intentionally delete classroom data.
- Prefer deployments between lessons. Keep a verified SQLite backup before later data-model changes.

## Current limits

Single service instance; small-pilot JSON room storage; no verified school accounts, automatic retention or full-class load certification. See README and VERIFICATION for the tested scope. A successful deployment is not a claim of tamper-proof attention monitoring.
