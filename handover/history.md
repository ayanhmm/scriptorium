# How Scriptorium came to be (story of the build)

The short version of what was built, in order, and why. The owner's exact decisions are in [decisions.md](decisions.md); commit by commit in [log/commits.md](log/commits.md); feature by feature in `Scriptorium/CHANGELOG.md`.

## Before: the novel and Obsidian (to 2026-11-16)
The owner is writing a story, *the novel* (a large cast across ancient and modern times). He tried planning it in Obsidian with the StoryLine plugin; it was "too heavy" for the one thing he needed most: **a timeline where each character is a coloured line, you can see where everyone is in every chapter, and lines meet when people meet**, editable from the interface itself.

## Day 1 (2026-11-17): the timeline app
A web page first, then "a separate app where I can edit properly": a **native Mac app** (Swift + WKWebView) around one page. Redesigned the same day after "not easy to use": **rows are places, columns are chapters**, straight lines, small marks, the chart starts empty, positions change only with Edit on. Then, in one long day (F1–F26 in the CHANGELOG): groups, filters, aliases, a details panel with columns, side notes, pictures, rich text, pinch zoom, arcs, appearances, dialogue, search, a story bible, the scene board.

## Day 2 (2026-11-18): Scriptorium, for any story, everywhere
- Words became **chapter / belonging / location**; **nothing about the novel in the code** (the story lives in its data); renamed **Scriptorium**.
- A **stories screen** (one folder per story, New story with example names), restore a previous version from the menu bar.
- A **browser version** (local Python server) and a **website** (static, free host): stories in a folder on the user's computer or in **their own Google Drive**; several folders; the front page with screenshots and short clips; ready for Cloudflare Pages.
- Standing rules from now on: **every change to the Mac app and the website**; **never touch git unless asked**; commits local only.

## 2026-11-19 to 21: settings, addresses, saving on purpose
Outside addresses moved to `settings.txt`; feedback form (optional); pictures load only when asked; no automatic `story.html` (a viewable copy on request); clean website addresses; small `card.json` for the stories screen; each view has its own address; **a Save button instead of autosave**; the story split into pieces (layouts 2 and 3).

## 2026-11-22 to 24: built for several writers
- **Layout 4**: a story as small files, each about one thing, so people sharing a synced folder rarely touch the same file.
- **Lazy loading** in steps: read text when needed, whole-story features on a copy, let go of unused texts.
- The owner asked for something **like git**: when files differ, show a diff to choose from. **Texts became lists of lines with ids**, merges go line by line, and a **three-pane merge** like IntelliJ (*Yours | Result | Theirs*).
- "This still doesn't save us from multiple people saving at the exact same time" → **saves take turns** (a lock file), **every version is kept**, lost saves and sync services' conflicted copies are found and merged back.
- Checked end to end by hand, in two real browser windows and in the Mac app's own window.

## 2026-11-26: AI, compare, presence, polish
- Claude was asked "any other feature worth adding?" and the owner chose: **a guide for AI agents** (import a story word for word), **compare any two versions** (and snapshots), **who else has the story open**. Continuity checks were kept for later.
- The guide grew a second task (**build the plan from the story**), the rule **ask, never change the story**, and **agent suggestions** in their own folder (per story) that the author ticks through like a diff (**File ▸ Import Agent Suggestions…**). Demo sets were made so he could try it.
- The local address became **`scriptorium.localhost`**; the website advertises importing; "Import a story" became a link; buttons back to "Start writing".
- **Light/dark in the browser** too; the stories screen got the website's look (website, then the app).
- **Autosave** (2, 5 or 10 minutes, with a warning when it fails) and **letting go of texts unused for 10 minutes**; the File menu **grouped into submenus**, All Stories removed.

## 2026-11-27: folding and the preferences folder
Jump to… folds by chapter; **every collapsible section starts collapsed**; Appearance as a submenu. The owner's taste for building apps was written down in a preferences folder (`app creation via claude/`) with a skill pointing to it.

## 2026-11-29: a review of the whole codebase, and this handover
Six read-only reviews of all the code; real bugs fixed (several could lose work), dead code removed, repeated code shared; no file formats changed; 693 checks pass ([log/code-review-2026-11-29.md](log/code-review-2026-11-29.md)). Then this folder, as a full handover for future chats.

## Not part of Scriptorium (don't mix in)
- The **character art** for the novel (Draw Things on the Mac, a folder of its own) is a separate pipeline in its own sessions.
- **Pixel Studios** / AI video work is a separate project.
