@echo off
rem The writing desk on its own, on Windows: the same as start.sh (item 30).   start.bat [port]   (default 7474; needs Java 21+, like Scriptorium)
rem Double-click it, or set NO_OPEN=1 first to not open the browser. Close this window to stop it.
if not exist "%~dp0..\addon-start.bat" goto :place
call "%~dp0..\addon-start.bat" writing-desk 7474 "%~dp0." %1
if errorlevel 1 if not defined NO_OPEN pause
exit /b

:place
echo Put this folder directly in Scriptorium\user-additional-features\ (not in a folder inside it), then run it again. 1>&2
if not defined NO_OPEN pause
exit /b 1
