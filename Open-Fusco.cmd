@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  python -X utf8 -m venv .venv
  if errorlevel 1 goto fail
)
if not exist ".venv\fusco12.ok" (
  .venv\Scripts\python.exe -m pip install --disable-pip-version-check -r requirements.txt
  if errorlevel 1 goto fail
  echo Ready>.venv\fusco12.ok
)
.venv\Scripts\python.exe -X utf8 local12.py
if not errorlevel 1 exit /b 0
:fail
echo Check Python 3.11+ and internet on first launch. See V12.md.
pause
exit /b 1
