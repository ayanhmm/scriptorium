#!/usr/bin/env python3
"""Records the short feature clips for the browser version's front page, from the real app on an invented story.

    python3 mac-app/src/build.py && python3 mac-app/tests/make-videos.py [clip ...]

Each clip is a script in tests/videos/ run in the app's hidden test mode after lib.js (which draws a cursor and a caption inside the
page and takes one picture per step). The pictures become a small silent MP4 plus a poster (docs/videos/<clip>.mp4, <clip>-poster.webp).
Needs ffmpeg. Nothing is recorded from your own stories.
"""
import glob, json, os, re, shutil, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = glob.glob(f"{glob.glob(ROOT + '/*.app')[0]}/Contents/MacOS/*")[0]
OUT = f"{ROOT}/docs/videos"
TICK = 0.11   # seconds per tick; a frame named f012h8 is shown for 8 ticks
CLIPS = {"place": "demo", "split": "salt", "board": "salt", "writing": "salt", "search": "salt"}


def story(kind, tmp):
    d = f"{tmp}/story"
    os.makedirs(d)
    if kind == "demo":   # the names-only example story: an empty chart
        data = json.load(open(f"{ROOT}/src/demo-story.json", encoding="utf-8"))
        data["meta"]["title"] = "The Salt Road"
    else:
        data = json.load(open(f"{ROOT}/tests/fixtures/salt-road.json", encoding="utf-8"))
    json.dump(data, open(f"{d}/data.json", "w", encoding="utf-8"), ensure_ascii=False)
    return d


def record(name):
    tmp = tempfile.mkdtemp(prefix="scriptorium-clip-")
    try:
        script = f"{tmp}/clip.js"
        open(script, "w", encoding="utf-8").write(open(f"{ROOT}/tests/videos/lib.js", encoding="utf-8").read() + "\n" + open(f"{ROOT}/tests/videos/{name}.js", encoding="utf-8").read())
        r = subprocess.run([APP, "--data-dir", story(CLIPS[name], tmp), "--test-script", script, "--size", "1100x690", "--snapshot", f"{tmp}/v"], capture_output=True, text=True, timeout=400)
        if "TEST SCRIPT FAILED" in r.stdout or "FATAL" in r.stdout or "TIMEOUT" in r.stdout:
            print(name, "failed:", [l for l in r.stdout.splitlines() if "FAIL" in l or "TIMEOUT" in l or "FATAL" in l][:3])
            return False
        frames = sorted((int(m.group(1)), int(m.group(2)), f) for f in glob.glob(f"{tmp}/v-f*h*.png") for m in [re.search(r"-f(\d+)h(\d+)\.png$", f)] if m)
        if len(frames) < 8:
            print(name, "took only", len(frames), "pictures")
            return False
        lst = f"{tmp}/frames.txt"
        with open(lst, "w") as f:
            for _, hold, path in frames:
                f.write(f"file '{path}'\nduration {hold * TICK:.3f}\n")
            f.write(f"file '{frames[-1][2]}'\n")
        os.makedirs(OUT, exist_ok=True)
        mp4 = f"{OUT}/{name}.mp4"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lst, "-vf", "fps=20,scale=1100:-2:flags=lanczos,format=yuv420p",
                        "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-movflags", "+faststart", "-an", mp4], check=True)
        from PIL import Image
        Image.open(frames[-1][2]).convert("RGB").resize((1100, 690), Image.LANCZOS).save(f"{OUT}/{name}-poster.webp", "WEBP", quality=84, method=6)
        print(f"{name}: {len(frames)} pictures, {os.path.getsize(mp4) // 1024} KB")
        return True
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    names = sys.argv[1:] or list(CLIPS)
    ok = all([record(n) for n in names])
    sys.exit(0 if ok else 1)
