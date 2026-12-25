@echo off
cd /d "%~dp0"
title Cono Diario
echo Anteprima di Cono Diario: http://localhost:8430
echo Per fermarla chiudi questa finestra.
start "" http://localhost:8430
python strumenti\anteprima.py 8430
pause
