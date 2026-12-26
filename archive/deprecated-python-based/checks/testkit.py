"""What both test runners share: how a changed file is looked up in a test map (review 2026-12-09 #7, #8)."""
import os
import subprocess


def map_entry(path, files):
    """The map's entry for this file: its own entry if it has one, otherwise the longest folder entry ("dir/") it is in; None when the map doesn't know it
    (the runner then runs everything). An empty list is a real answer: nothing to run for this file."""
    if path in files:
        return files[path]
    best = None
    for k in files:
        if k.endswith("/") and path.startswith(k) and (best is None or len(k) > len(best)):
            best = k
    return None if best is None else files[best]


# ----- the same checks on a Mac, on Linux and on Windows

ON_WINDOWS = os.name == "nt"


def starter(home):
    """The command that builds and starts the app here."""
    return f"{home}\\run.bat" if ON_WINDOWS else f"{home}/run.sh"


def inside(path, folder):
    """Where path is inside folder, with / on every computer."""
    return os.path.relpath(path, folder).replace(os.sep, "/")


def end(proc):
    """Stops a server a check started. On Windows run.bat starts Java as a program of its own, so the whole family goes."""
    if proc.poll() is not None:
        return
    if ON_WINDOWS:
        subprocess.run(["taskkill", "/PID", str(proc.pid), "/T", "/F"], capture_output=True)
    else:
        proc.terminate()
    try:
        proc.wait(5)
    except subprocess.TimeoutExpired:
        proc.kill()


def in_trash(home, folder):
    """Did a deleted story reach the Trash? On Windows it is in the real Recycle Bin, under a name of Windows' own: there the
    check of the story being gone, beside this one, and the Java group windows_files say it."""
    return ON_WINDOWS or os.path.isfile(f"{home}/.Trash/{folder}/data.json")
