# windows

What `run.bat` needs on Windows. `find-java.bat` finds a Java 21 or newer (a JDK) and `AppBuilder.java` builds the app when a source changed. A change to how `run.sh` builds goes into `AppBuilder.java` too; the check `windows_start` compares what the two make.
