# Working with the owner on Scriptorium

His general way of working is in the preferences folder (`app creation via claude/rules/working-with-ayan.md`, `rules/non-negotiables.md`); read those. What mattered most on this project:

- **Numbered batches** of requests, often with typos; build all of them, check each by hand, then stop. Follow-ups correct or extend one item ("this is very bad ui", "change to cards", "make it look good basically").
- **Every version**: "make sure all changes you make are to both the website and the app"; "if possible do this for the app as well" means do it.
- **Git**: never run any git command unless his message asks ("Commit locally" = commit everything, never push). Claude broke this twice by adding `git` to a check; it was blocked and admitted each time.
- **His real story is private**: `user-data/my-story/` is never touched by tests; demo data is made separately and he is told how to remove it. Never put his story's content in these notes.
- **Checked for real**: tests plus by-hand checks (browser pane, the Mac app's test mode, screenshots); say exactly what was and wasn't checked (for example "I didn't click the Mac menu bar by hand").
- **Questions to check something** ("the AI suggestions are only loaded when the button is pressed, right?") get a plain answer after reading the code.
- **"Not required"** → record under *Turned down* and never offer again.
- **He tests things right away in his running app**: remind him to quit and reopen (⌘Q) after a build; if he says something doesn't work, first check whether his app predates the build.
- **He likes**: git-like ideas (diffs, line merges, versions), engineering care (lazy loading, memory, autosave with warnings), tidy grouped menus, collapsed sections, a polished look matching the website, AI that suggests and never takes over, demo data to try things.
- **He forks sessions** to work in parallel (for example a fork wrote the preferences folder). Don't let two sessions change the same files at once.
- **Handover notes**: since 2026-11-29 he wants this folder kept up to date in every task, like the preferences folder ([handover-upkeep.md](handover-upkeep.md)).
