# guide

The user's guide as the app shows it, the page `/guide` (and `/guide/<part>`): the parts are the files of `docs/guide/*.md` (not its README.md), their pictures are in `docs/guide/pictures/`. `api/`: what the page's route asks (`Guide`). `service/`: the names it may read (letters, digits, `-`, `_` and inner dots only: no folder, no `..`); the files are read by `store/dao/app/GuideFilesDao`, which never follows a shortcut out of the folder. The Markdown is shown by the page itself (`static/page/guide/`), as text, never as HTML.
