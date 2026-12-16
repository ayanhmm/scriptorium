"""What both test runners share: how a changed file is looked up in a test map (review 2026-12-09 #7, #8)."""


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
