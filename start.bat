@echo off
rem Double-click in File Explorer to start Scriptorium (it opens in your browser). Close this window to stop it.
title Scriptorium
call "%~dp0run.bat" --open
if errorlevel 1 pause
