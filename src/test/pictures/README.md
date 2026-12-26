# src/test/pictures/

Takes the pictures of the guide and the intro page again, and records the intro page's clips, from the app as it is now. Run it after a change one can see:

```bash
python3 src/test/pictures/make_pictures.py                  # everything, about 2 minutes
python3 src/test/pictures/make_pictures.py stills map home  # only these pictures
python3 src/test/pictures/make_pictures.py clips save       # only this clip
```

It starts the app on a scratch folder with an invented story, so nothing of yours is ever shown. Needs Google Chrome, Node 22, `cwebp` and `ffmpeg` (`brew install webp ffmpeg`).

- `make_pictures.py`: starts the app, runs the two scripts, tidies up.
- `demo.py`: the invented story, *The Salt Road* (the tests' own, with a map and more scenes).
- `camera.js`: a headless Chrome with a mouse one can see: open, click, type, take a picture, record.
- `shots.js`: the still pictures, one step each (`docs/guide/pictures/`, `static/img/`).
- `clips.js`: the clips, one act each (`static/video/`: the MP4 and its first picture).

Look at every picture before keeping it.
