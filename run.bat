@echo off
rem Build (only when the Java sources changed) and start Scriptorium on Windows.   run.bat [--open] [--port N] [--no-open]
rem The same as run.sh on a Mac: needs Java 21+ (a JDK, with javac). No libraries, no Maven.
rem SCRIPTORIUM_CLASSES builds into (and runs from) another folder instead: the tests use their own.
setlocal
cd /d "%~dp0"
chcp 65001 >nul 2>&1
call "%~dp0src\main\windows\find-java.bat"
if errorlevel 1 exit /b 1
if not defined SCRIPTORIUM_CLASSES set "SCRIPTORIUM_CLASSES=build\classes"
"%SCRIPTORIUM_JAVA%" src\main\windows\AppBuilder.java
if errorlevel 1 exit /b 1
if "%~1"=="--build-only" exit /b 0
rem Memory: the same ceiling as run.sh. SCRIPTORIUM_HEAP sets another.
if not defined SCRIPTORIUM_HEAP set "SCRIPTORIUM_HEAP=768m"
rem SCRIPTORIUM_CLASS_LOG (the test maps' tracing, src/test/checks/make_map.py): the classes loaded are logged to that file.
set "SCRIPTORIUM_LOG_OPT="
if defined SCRIPTORIUM_CLASS_LOG set "SCRIPTORIUM_LOG_OPT=-Xlog:class+load=info:file="%SCRIPTORIUM_CLASS_LOG%""
"%SCRIPTORIUM_JAVA%" -Xms16m -Xmx%SCRIPTORIUM_HEAP% -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Xss512k %SCRIPTORIUM_LOG_OPT% -Dstdout.encoding=UTF-8 -Dstderr.encoding=UTF-8 -Dscriptorium.home=. -cp "%SCRIPTORIUM_CLASSES%" scriptorium.Main %*
exit /b %errorlevel%
