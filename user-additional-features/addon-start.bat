@echo off
rem What every add-on's start.bat does (the same as addon-start.sh on a Mac or Linux, item 30): builds Scriptorium, then runs it as
rem that one tool, on its own stories folder (the add-on's user-data\) and its own port (any free one if that is busy).
rem   addon-start.bat <add-on id> <default port> <the add-on's folder> [port]
if "%~3"=="" goto :alone
setlocal
set "ADDON=%~1"
set "PORT=%~2"
if not "%~4"=="" set "PORT=%~4"
for %%h in ("%~3") do set "HERE=%%~fh"
for %%a in ("%~dp0..") do set "APP=%%~fa"
if not exist "%APP%\run.bat" goto :place
if not exist "%HERE%\user-data" mkdir "%HERE%\user-data"
set "OPEN=--open"
if defined NO_OPEN set "OPEN=--no-open"
set "SCRIPTORIUM_TOOL=%ADDON%"
set "SCRIPTORIUM_DATA_DIR=%HERE%\user-data"
call "%APP%\run.bat" --port %PORT% %OPEN%
exit /b %errorlevel%

:alone
echo Run an add-on's own start.bat: this file is only the part they share. 1>&2
exit /b 1
:place
echo Put this folder directly in Scriptorium\user-additional-features\ (not in a folder inside it), then run it again. 1>&2
exit /b 1
