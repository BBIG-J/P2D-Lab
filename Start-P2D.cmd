@echo off
setlocal
cd /d "%~dp0"
set PYBAMM_DISABLE_TELEMETRY=true
set PYTHONUTF8=1
set OPENBLAS_NUM_THREADS=1
set OMP_NUM_THREADS=1
echo Starting P2D Lab. Keep this window open. Press Ctrl+C to stop.
runtime\python.exe -u app\local_start.py %*
if errorlevel 1 pause
