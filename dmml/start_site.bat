@echo off
REM Preview the course website locally at http://localhost:8000
REM Requires Python (e.g. from Anaconda). Close this window to stop the server.
cd /d "%~dp0"
start "" http://localhost:8000/index.html
python -m http.server 8000
