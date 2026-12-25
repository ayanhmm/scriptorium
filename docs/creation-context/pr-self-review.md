# How a change is reviewed before it's kept (self-review, like a pull request)

Made 2026-12-16 at the owner's request, after Pixel Studios' own `docs/creation-context/pr-self-review.md`. Since 2026-12-16 `main` on GitHub (`ayanhmm/scriptorium`) takes changes through pull requests, and only the owner merges them. A "PR" here is a GitHub pull request, or a set of changes not pushed yet (work not committed, one local commit or a range of them). Follow this whenever the owner asks for a review of a change. A review is a numbered list of changes required, each checked in the code. It changes no code unless the owner says "fix them", and then only the numbers he picks. For a review of the whole app, use the code-review-for-projects skill instead.

## 1. Read first
- [start-here.md](start-here.md), [process/working-with-ayan.md](process/working-with-ayan.md) (his rules) and [decisions.md](decisions.md). Then the architecture file for the area ([architecture/](architecture/)), [web-java.md](web-java.md), and the restructure's layout rules ([restructure/plan-2026-12-11.md](restructure/plan-2026-12-11.md), [progress.md](restructure/progress.md)).
- The change's own claims are in its [changelog](changelog.md) entry, its row in [log/session-log.md](log/session-log.md) and its commit message: check every one.
- **Getting the change:** git only when the owner's message asks for it (a request to review a commit or a branch counts). Use `git show <commit>`, or `git diff <base>..<head>`, or the working tree for work not committed. Read the whole diff, then the code around it: callers, the other add-ons, the page parts and Java classes that use what changed. Compare with the current commit, which may already hold later changes. Without git, compare against a copy of the folder from before the change. For a pull request on GitHub, its diff is at `https://patch-diff.githubusercontent.com/raw/ayanhmm/scriptorium/pull/<n>.diff`; review an open one against the current `main` and name the files that will conflict.

## 2. What to check
- **Correctness:**
  - inputs: empty, odd, very long, names in Devanagari and other scripts, and ids like `constructor` or `__proto__`;
  - stories in every layout (one file, layouts 2, 3 and 4), texts not read yet (lazy loading), unreadable or damaged files;
  - two windows or writers saving at once, merges, and undo across a merge;
  - errors said to the user in plain words, never a dropped request.
- **Data safety:** nothing written without the owner's say. No save lost: versions, lost saves, backups. The save turn is given back on every failure. Nothing read or written through a shortcut (symbolic link). Limits refuse rather than cut. `user-data/` is never touched.
- **Regressions:**
  - old stories still open;
  - a save writes only what changed (a story without a feature gets no new file for it);
  - every add-on works present **and absent** (a "taken out" test for each);
  - the viewable copy, the website's pages, the stories screen and the AI guide all still work.
- **Security:**
  - only this Mac;
  - the secret cookie (named after the port) and the `X-TL` header on every request that changes something;
  - story text never put into the page as markup;
  - every colour checked before it reaches a style (`safeColor`, `validMaps`);
  - file and picture names matched against the storage rules;
  - sizes counted in bytes.
- **Rules:**
  - the layout guard: a package per feature with `api/` and `service/`, every file path built in `store/dao/`;
  - a README in each code folder;
  - files at most 500 lines, aiming for 300;
  - add-ons independent: everything of an add-on lives in its folder, including its menu entries and views, and the core names no add-on, only general hooks such as `ADDONS.<id>` and `addOnView`;
  - outside addresses in `addresses.json` (built-in in `src/main/resources/configs/`, the owner's in `user-data/.settings/configs/`);
  - no `//` comment in the middle of a one-line script;
  - changes go to the Java app only, with `archive/` left as it is.
- **Tests:**
  - each fix has a check that fails on the code before it. Prove it on a scratch copy without the change; say so when a race can't be tested;
  - new tests and new files are in the test maps (`src/test/checks/map_check.py` lists what they don't know);
  - GitHub's run on the PR is its test run: every fifth PR runs the whole suite, the others only what the maps give their changed files, and later pushes rerun what failed plus what changed (see [process/tests.md](process/tests.md), "On GitHub"). A quick local run of the PR's own checks (`src/test/run.sh --files …`) is fine; give the counts of the run you rely on.
- **Docs** kept in step: [changelog.md](changelog.md), the guide in `docs/guide/`, the add-on's README, the AI guide (`static/page/ai-guide.md`) when the story files change, this handover (README status, session log, commits, topic files) and the preferences folder ("app creation via claude").
- **Verify every finding** in the code before reporting it, and drop the ones that don't hold up.

## 3. How to run it
- For a big change, use parallel readers, one per area (Java, the page, an add-on, the tests and docs). They're read-only and told the rules above. A fresh reader is not anchored on the author's own view.
- Any check by hand or in a browser runs on a scratch copy, with a scratch stories folder and a free port. Never use the owner's running app or his `user-data/`. Use `/usr/local/bin/python3`.

## 4. The report
A numbered list:
- the severity (high, medium or low), and whether it's Confirmed or Likely;
- `file:line`, saying whether it's in the change or on the current commit;
- what is wrong, with a failure scenario;
- the fix.

Split it into **change before keeping it** and **nice to have**. Say plainly when the change is fine, and name the commits (or the work not committed) that were reviewed. Save it as `log/pr-review-YYYY-MM-DD-<topic>.md`, add a row to the session log, and ask the owner which numbers to fix.

## 5. Posting
For a GitHub pull request, post the findings as one comment on that PR when the owner asks, as Pixel Studios does: "the owner" rather than a name, and never secrets, local paths or user data. For changes not pushed, the report is the file, plus a short summary in the chat.
