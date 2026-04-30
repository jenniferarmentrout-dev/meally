@echo off
cd /d C:\Users\jenni\meally-api
set /p EMAIL=Email address:
set /p DURATION=Duration (permanent / 3 / 6):
python grant_comp_gold.py %EMAIL% %DURATION%
pause
